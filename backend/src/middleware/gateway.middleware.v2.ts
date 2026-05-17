import { Request, Response, NextFunction } from 'express';
import { createProxyMiddleware, responseInterceptor } from 'http-proxy-middleware';
import { routeCacheServiceV2 } from '../services/RouteCacheServiceV2';
import { rateLimitMiddlewareV2 } from './rateLimit.middleware.v2';
import { ServiceDiscovery } from '../services/ServiceDiscovery';
import { CanaryService } from '../services/CanaryService';
import { metricsService } from '../services/MetricsService';

export class GatewayMiddlewareV2 {
  private static instance: GatewayMiddlewareV2;
  private proxyCache: Map<string, any>;

  private constructor() {
    this.proxyCache = new Map();
    console.log('GatewayMiddlewareV2 initialized');
  }

  public static getInstance(): GatewayMiddlewareV2 {
    if (!GatewayMiddlewareV2.instance) {
      GatewayMiddlewareV2.instance = new GatewayMiddlewareV2();
    }
    return GatewayMiddlewareV2.instance;
  }

  private getProxy(target: string) {
    let proxy = this.proxyCache.get(target);

    if (!proxy) {
      proxy = createProxyMiddleware({
        target,
        changeOrigin: true,
        followRedirects: false,
        secure: false,
        xfwd: true,
        on: {
          proxyRes: responseInterceptor(async (responseBuffer, proxyRes, req, res) => {
            metricsService.incrementCounter('gateway_proxy_responses_total', {
              status: proxyRes.statusCode?.toString() || 'unknown',
            });
            return responseBuffer;
          }),
          error: (err, req, res) => {
            console.error('Proxy error:', err);
            metricsService.incrementCounter('gateway_proxy_errors_total');
          },
        },
      });

      this.proxyCache.set(target, proxy);
    }

    return proxy;
  }

  private async resolveTargetUrl(targetUrl: string): Promise<string> {
    if (targetUrl.startsWith('service://')) {
      const serviceName = targetUrl.replace('service://', '');
      const resolved = await ServiceDiscovery.resolveService(serviceName);
      if (resolved) {
        return resolved;
      }
      throw new Error(`Service discovery failed for: ${serviceName}`);
    }
    return targetUrl;
  }

  public middleware() {
    const rateLimiter = rateLimitMiddlewareV2.middleware({
      requestsPerSecond: 1000,
      burstMultiplier: 5,
      maxQueueLength: 1000,
      maxWaitTime: 500,
    });

    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      const startTime = process.hrtime.bigint();

      try {
        await rateLimiter(req, res, async () => {
          const domain = req.hostname;
          const path = req.path;
          const headers: Record<string, string> = {};
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') {
              headers[key] = value;
            }
          }

          const route = await routeCacheServiceV2.matchRoute(domain, path, headers);

          if (!route) {
            res.status(404).json({
              error: 'Not Found',
              message: 'No matching route found',
            });
            return;
          }

          const canaryRules = await CanaryService.getRulesForRoute(route.id);
          let targetUrl = route.targetUrl;
          let isCanary = false;

          if (canaryRules.length > 0) {
            const canaryMatch = await CanaryService.matchCanary(req, canaryRules);
            if (canaryMatch) {
              isCanary = true;
              targetUrl = canaryMatch.targetUrl || await this.resolveTargetUrl(`service://${canaryMatch.serviceName}`);
              res.setHeader('X-Canary', 'true');
              res.setHeader('X-Canary-Version', canaryMatch.versionTag);
            }
          }

          if (!isCanary) {
            targetUrl = await this.resolveTargetUrl(targetUrl);
          }

          res.setHeader('X-Route-Id', route.id);
          res.setHeader('X-Route-Name', route.name);

          const proxy = this.getProxy(targetUrl);

          metricsService.incrementCounter('gateway_requests_total', {
            route: route.id,
            method: req.method,
          });

          proxy(req, res, (err?: any) => {
            if (err) {
              console.error('Proxy middleware error:', err);
              res.status(503).json({
                error: 'Service Unavailable',
                message: 'Failed to proxy request',
              });
            }

            const endTime = process.hrtime.bigint();
            const durationMs = Number(endTime - startTime) / 1000000;

            metricsService.observeHistogram('gateway_request_duration_seconds', durationMs / 1000, {
              route: route.id,
              method: req.method,
            });
          });
        });
      } catch (error) {
        console.error('Gateway middleware error:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    };
  }
}

export const gatewayMiddlewareV2 = GatewayMiddlewareV2.getInstance().middleware();
