import redisClient from '../config/redis';
import { Request } from 'express';

export interface RateLimitConfig {
  enabled: boolean;
  qps: number;
  dimension: 'ip' | 'user' | 'app';
}

export class RateLimitService {
  private static readonly WINDOW_SECONDS = 60;

  static async checkRateLimit(
    routeId: string,
    config: RateLimitConfig,
    req: Request
  ): Promise<{ allowed: boolean; remaining: number; reset: number }> {
    if (!config.enabled) {
      return { allowed: true, remaining: -1, reset: -1 };
    }

    const dimensionValue = this.getDimensionValue(config.dimension, req);
    const key = `ratelimit:${config.dimension}:${dimensionValue}:${routeId}`;
    
    const now = Date.now();
    const windowStart = now - (this.WINDOW_SECONDS * 1000);

    try {
      const pipeline = redisClient.multi();
      pipeline.zRemRangeByScore(key, 0, windowStart);
      pipeline.zAdd(key, { score: now, value: now.toString() });
      pipeline.zCard(key);
      pipeline.expire(key, this.WINDOW_SECONDS);

      const results = await pipeline.exec() as any[];
      const currentCount = results[2] as number;

      const allowed = currentCount <= config.qps;
      const remaining = Math.max(0, config.qps - currentCount);
      const reset = now + (this.WINDOW_SECONDS * 1000);

      return { allowed, remaining, reset };
    } catch (error) {
      console.error('Rate limit check failed:', error);
      return { allowed: true, remaining: -1, reset: -1 };
    }
  }

  private static getDimensionValue(dimension: string, req: Request): string {
    switch (dimension) {
      case 'ip':
        return this.getClientIp(req);
      case 'user':
        return req.authContext?.userId || 'anonymous';
      case 'app':
        return req.authContext?.appId || 'anonymous';
      default:
        return this.getClientIp(req);
    }
  }

  private static getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'] as string;
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || 'unknown';
  }
}
