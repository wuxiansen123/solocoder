import { Request } from 'express';
import axios from 'axios';
import MirrorRule from '../models/MirrorRule';
import { createHash } from 'crypto';

export class RequestMirror {
  private static mirrorRulesCache: Map<string, MirrorRule[]> = new Map();
  private static lastCacheUpdate = 0;
  private static readonly CACHE_TTL = 60000;

  static async mirrorRequest(req: Request, originalTarget: string): Promise<void> {
    const routeId = (req as any).route?.id;
    if (!routeId) return;

    const rules = await this.getMirrorRules(routeId);
    for (const rule of rules) {
      if (!rule.enabled) continue;
      if (!this.shouldMirror(req, rule.mirrorPercent)) continue;

      this.sendMirrorRequest(req, rule).catch(err => {
        console.error('Mirror request failed:', err.message);
      });
    }
  }

  private static shouldMirror(req: Request, percent: number): boolean {
    if (percent >= 100) return true;
    if (percent <= 0) return false;

    const requestId = (req as any).traceId || req.ip || Date.now().toString();
    const hash = createHash('md5').update(requestId).digest('hex');
    const hashNum = parseInt(hash.substring(0, 8), 16);
    return (hashNum % 100) < percent;
  }

  private static async sendMirrorRequest(req: Request, rule: MirrorRule): Promise<void> {
    const targetUrl = rule.mirrorTarget;
    const path = req.path;
    const fullUrl = targetUrl.replace(/\/$/, '') + path;

    const headers: any = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (key.toLowerCase() !== 'host' && value !== undefined) {
        headers[key] = value;
      }
    }
    headers['x-mirror-request'] = 'true';
    headers['x-original-target'] = req.hostname;

    try {
      await axios({
        method: req.method as any,
        url: fullUrl,
        headers,
        data: req.body,
        params: req.query as any,
        timeout: 5000,
        validateStatus: () => true
      });
    } catch (error: any) {
      console.debug(`Mirror request to ${fullUrl} failed: ${error.message}`);
    }
  }

  private static async getMirrorRules(routeId: string): Promise<MirrorRule[]> {
    const now = Date.now();
    if (now - this.lastCacheUpdate > this.CACHE_TTL) {
      await this.refreshCache();
    }
    return this.mirrorRulesCache.get(routeId) || [];
  }

  private static async refreshCache(): Promise<void> {
    try {
      const rules = await MirrorRule.findAll({
        where: { enabled: true }
      });

      const newCache = new Map<string, MirrorRule[]>();
      for (const rule of rules) {
        const routeRules = newCache.get(rule.routeId) || [];
        routeRules.push(rule);
        newCache.set(rule.routeId, routeRules);
      }

      this.mirrorRulesCache = newCache;
      this.lastCacheUpdate = Date.now();
    } catch (error) {
      console.error('Failed to refresh mirror rules cache:', error);
    }
  }

  static async refreshRulesCache(): Promise<void> {
    await this.refreshCache();
  }
}
