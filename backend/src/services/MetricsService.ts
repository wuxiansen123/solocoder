import client from 'prom-client';
import { Request, Response } from 'express';

export class MetricsService {
  private httpRequestTotal: client.Counter;
  private httpRequestDurationMs: client.Histogram;
  private httpUpstreamDurationMs: client.Histogram;
  private activeRequests: client.Gauge;

  constructor() {
    client.register.clear();

    this.httpRequestTotal = new client.Counter({
      name: 'http_request_total',
      help: 'Total number of HTTP requests',
      labelNames: ['route', 'method', 'status', 'domain']
    });

    this.httpRequestDurationMs = new client.Histogram({
      name: 'http_request_duration_ms',
      help: 'HTTP request duration in milliseconds',
      labelNames: ['route', 'method', 'domain'],
      buckets: [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]
    });

    this.httpUpstreamDurationMs = new client.Histogram({
      name: 'http_upstream_duration_ms',
      help: 'HTTP upstream service duration in milliseconds',
      labelNames: ['route', 'method', 'domain'],
      buckets: [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]
    });

    this.activeRequests = new client.Gauge({
      name: 'http_active_requests',
      help: 'Number of active HTTP requests',
      labelNames: ['route', 'domain']
    });
  }

  startRequestMetrics(req: Request): void {
    const routeId = (req as any).route?.id || 'unknown';
    const domain = req.hostname || 'unknown';
    this.activeRequests.inc({ route: routeId, domain });
  }

  endRequestMetrics(
    req: Request,
    res: Response,
    startTime: number,
    upstreamStartTime?: number
  ): void {
    const routeId = (req as any).route?.id || 'unknown';
    const domain = req.hostname || 'unknown';
    const duration = Date.now() - startTime;

    this.activeRequests.dec({ route: routeId, domain });

    this.httpRequestTotal.inc({
      route: routeId,
      method: req.method,
      status: res.statusCode.toString(),
      domain
    });

    this.httpRequestDurationMs.observe(
      { route: routeId, method: req.method, domain },
      duration
    );

    if (upstreamStartTime) {
      const upstreamDuration = Date.now() - upstreamStartTime;
      this.httpUpstreamDurationMs.observe(
        { route: routeId, method: req.method, domain },
        upstreamDuration
      );
    }
  }

  async getMetrics(): Promise<string> {
    return client.register.metrics();
  }

  getContentType(): string {
    return client.register.contentType;
  }
}

export const metricsService = new MetricsService();
