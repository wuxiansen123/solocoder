import { Request, Response, NextFunction } from 'express';
import { createProxyMiddleware, responseInterceptor } from 'http-proxy-middleware';
import { routeCacheService } from '../services/RouteCacheService';
import { RateLimitService } from '../services/RateLimitService';
import { CircuitBreakerService } from '../services/CircuitBreakerService';
import { pluginManager } from '../plugins/pluginManager';
import { accessLogService } from '../services/AccessLogService';
import { metricsService } from '../services/MetricsService';
import { CanaryService } from '../services/CanaryService';
import { VersionService } from '../services/VersionService';
import { ServiceDiscovery } from '../services/ServiceDiscovery';
import { RequestMirror } from '../services/RequestMirror';
import { v4 as uuidv4 } from 'uuid';

export const gatewayMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const startTime = Date.now();
  (req as any).traceId = req.headers['x-trace-id'] as string || uuidv4();
  res.setHeader('X-Trace-Id', (req as any).traceId);

  const route = routeCacheService.matchRoute(req.path, req.hostname);

  if (!route) {
    res.status(404).json({ error: 'Route not found' });
    return;
  }

  (req as any).route = route;

  const versionCheck = await VersionService.matchVersion(req, route);
  if (versionCheck.isGone) {
    VersionService.applyDeprecatedHeaders(res, versionCheck.version);
    res.status(410).json({ error: 'API version deprecated' });
    return;
  }
  if (versionCheck.isDeprecated) {
    VersionService.applyDeprecatedHeaders(res, versionCheck.version);
  }

  const canaryRules = await CanaryService.getRulesForRoute(route.id);
  const canaryMatch = CanaryService.matchCanary(req, canaryRules);
  let targetUrl = route.targetUrl;

  if (canaryMatch) {
    if (canaryMatch.targetUrl) {
      targetUrl = canaryMatch.targetUrl;
    } else if (canaryMatch.serviceName) {
      try {
        targetUrl = await ServiceDiscovery.resolveTargetUrl(`service://${canaryMatch.serviceName}`);
      } catch (e) {
        console.warn('Canary service resolution failed, using default target');
      }
    }
    res.setHeader('X-Canary', 'true');
    res.setHeader('X-Canary-Version', canaryMatch.versionTag);
  } else {
    if (targetUrl.startsWith('service://')) {
      try {
        targetUrl = await ServiceDiscovery.resolveTargetUrl(targetUrl);
      } catch (e) {
        res.status(503).json({ error: 'Service discovery failed' });
        return;
      }
    }
  }

  const circuitCheck = await CircuitBreakerService.checkCircuitState(route.id, route.circuitBreaker);
  if (!circuitCheck.allowed) {
    res.status(503).json({ error: 'Service temporarily unavailable (circuit breaker open)' });
    return;
  }

  const rateLimitCheck = await RateLimitService.checkRateLimit(route.id, route.rateLimit, req);
  if (!rateLimitCheck.allowed) {
    res.setHeader('X-RateLimit-Limit', route.rateLimit.qps);
    res.setHeader('X-RateLimit-Remaining', 0);
    res.setHeader('X-RateLimit-Reset', Math.floor(rateLimitCheck.reset / 1000));
    res.status(429).json({ error: 'Rate limit exceeded' });
    return;
  }

  if (rateLimitCheck.remaining >= 0) {
    res.setHeader('X-RateLimit-Limit', route.rateLimit.qps);
    res.setHeader('X-RateLimit-Remaining', rateLimitCheck.remaining);
    res.setHeader('X-RateLimit-Reset', Math.floor(rateLimitCheck.reset / 1000));
  }

  try {
    await pluginManager.applyRequestPlugins(req, route.plugins);
  } catch (error: any) {
    res.status(500).json({ error: `Plugin error: ${error.message}` });
    return;
  }

  metricsService.startRequestMetrics(req);

  RequestMirror.mirrorRequest(req, targetUrl).catch(err => {
    console.debug('Mirror request error:', err);
  });

  const proxy = createProxyMiddleware({
    target: targetUrl,
    changeOrigin: true,
    timeout: route.timeoutMs,
    proxyTimeout: route.timeoutMs,
    pathRewrite: {
      [`^${route.pathPrefix}`]: ''
    },
    on: {
      proxyReq: (proxyReq, req, res) => {
        (req as any).upstreamStartTime = Date.now();
      },
      proxyRes: responseInterceptor(async (responseBuffer, proxyRes, req, res) => {
        try {
          await pluginManager.applyResponsePlugins(res, route.plugins);
        } catch (error) {
          console.error('Response plugin error:', error);
        }

        if (proxyRes.statusCode && proxyRes.statusCode < 500) {
          await CircuitBreakerService.recordSuccess(route.id);
          if (canaryMatch) {
            await CanaryService.recordRequest(canaryMatch.id, proxyRes.statusCode);
          }
        } else if (proxyRes.statusCode && proxyRes.statusCode >= 500) {
          await CircuitBreakerService.recordError(route.id, route.circuitBreaker);
          if (canaryMatch) {
            await CanaryService.recordRequest(canaryMatch.id, proxyRes.statusCode);
          }
        }

        return responseBuffer;
      }),
      error: async (err, req, res) => {
        await CircuitBreakerService.recordError(route.id, route.circuitBreaker);
        if (canaryMatch) {
          await CanaryService.recordRequest(canaryMatch.id, 502);
        }
        
        if (!res.headersSent) {
          res.status(502).json({ error: 'Bad gateway' });
        }
      }
    }
  });

  res.on('finish', () => {
    metricsService.endRequestMetrics(
      req,
      res,
      startTime,
      (req as any).upstreamStartTime
    );
    accessLogService.recordRequest(
      req,
      res,
      startTime,
      (req as any).upstreamStartTime,
      route.id
    );
  });

  proxy(req, res, next);
};
