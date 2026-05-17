import Route from '../models/Route';
import axios from 'axios';
import { Agent as HttpAgent } from 'http';
import { Agent as HttpsAgent } from 'https';

export interface WarmupResult {
  targetUrl: string;
  success: boolean;
  durationMs: number;
  error?: string;
}

export class ConnectionWarmer {
  private static httpAgent = new HttpAgent({ keepAlive: true, maxSockets: 10 });
  private static httpsAgent = new HttpsAgent({ keepAlive: true, maxSockets: 10 });

  static async warmupAllRoutes(): Promise<WarmupResult[]> {
    const routes = await Route.findAll({
      where: { enabled: true, prewarmEnabled: true }
    });

    const results: WarmupResult[] = [];

    for (const route of routes) {
      if (!route.targetUrl) continue;

      const result = await this.warmupTarget(route.targetUrl);
      results.push(result);
    }

    return results;
  }

  static async warmupTarget(targetUrl: string): Promise<WarmupResult> {
    const startTime = Date.now();

    try {
      const url = targetUrl.replace(/\/$/, '') + '/health';
      const isHttps = url.startsWith('https');

      await axios({
        method: 'HEAD',
        url,
        timeout: 5000,
        httpAgent: isHttps ? undefined : this.httpAgent,
        httpsAgent: isHttps ? this.httpsAgent : undefined,
        validateStatus: () => true
      });

      return {
        targetUrl,
        success: true,
        durationMs: Date.now() - startTime
      };
    } catch (error: any) {
      return {
        targetUrl,
        success: false,
        durationMs: Date.now() - startTime,
        error: error.message
      };
    }
  }

  static async warmupRoute(routeId: string): Promise<WarmupResult | null> {
    const route = await Route.findByPk(routeId);
    if (!route || !route.targetUrl) return null;

    return this.warmupTarget(route.targetUrl);
  }

  static startWarmupScheduler(): void {
    setInterval(() => {
      this.warmupAllRoutes().catch(err => {
        console.error('Connection warmup failed:', err);
      });
    }, 300000);

    setTimeout(() => {
      this.warmupAllRoutes().catch(err => {
        console.error('Initial connection warmup failed:', err);
      });
    }, 10000);

    console.log('Connection warmup scheduler started');
  }
}
