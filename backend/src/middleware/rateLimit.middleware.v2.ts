import { Request, Response, NextFunction } from 'express';
import redisClient from '../config/redis';

interface TokenBucket {
  tokens: number;
  lastRefillTime: bigint;
  bucketCapacity: number;
  maxBurstCapacity: number;
  refillRate: number;
}

interface LeakyBucket {
  queue: Array<{ resolve: () => void; timestamp: number }>;
  maxQueueLength: number;
  maxWaitTime: number;
  dripRate: number;
  lastDripTime: bigint;
  isDripping: boolean;
}

interface RateLimitConfig {
  requestsPerSecond: number;
  burstMultiplier?: number;
  maxQueueLength?: number;
  maxWaitTime?: number;
  keyGenerator?: (req: Request) => string;
}

interface LocalRateLimitState {
  tokenBucket: TokenBucket;
  leakyBucket: LeakyBucket;
  localUsage: number;
  lastSyncTime: bigint;
}

export class RateLimitMiddlewareV2 {
  private static instance: RateLimitMiddlewareV2;
  private localStates: Map<string, LocalRateLimitState>;
  private syncInterval: NodeJS.Timeout | null;
  private nodeId: string;
  private readonly SYNC_INTERVAL_MS = 100;
  private readonly REDIS_KEY_PREFIX = 'gateway:ratelimit';

  private INCR_EXPIRE_LUA = `
    local key = KEYS[1]
    local ttl = tonumber(ARGV[1])
    local current = redis.call('INCR', key)
    if current == 1 then
        redis.call('EXPIRE', key, ttl)
    end
    return current
  `;

  private constructor() {
    this.localStates = new Map();
    this.nodeId = `node_${process.pid}_${Date.now()}`;
    this.startSyncScheduler();
    console.log(`RateLimitMiddlewareV2 initialized with nodeId: ${this.nodeId}`);
  }

  public static getInstance(): RateLimitMiddlewareV2 {
    if (!RateLimitMiddlewareV2.instance) {
      RateLimitMiddlewareV2.instance = new RateLimitMiddlewareV2();
    }
    return RateLimitMiddlewareV2.instance;
  }

  private startSyncScheduler(): void {
    this.syncInterval = setInterval(() => {
      this.syncWithRedis().catch(err =>
        console.error('Error syncing rate limit state:', err)
      );
    }, this.SYNC_INTERVAL_MS);
  }

  private async syncWithRedis(): Promise<void> {
    const now = process.hrtime.bigint();
    const pipeline = redisClient.multi();

    for (const [key, state] of this.localStates) {
      const usage = state.localUsage;
      if (usage > 0) {
        const redisKey = `${this.REDIS_KEY_PREFIX}:${key}:usage`;
        const nodeKey = `${this.REDIS_KEY_PREFIX}:${key}:nodes:${this.nodeId}`;

        pipeline.incrBy(redisKey, usage);
        pipeline.expire(redisKey, 2);
        pipeline.set(nodeKey, usage.toString(), { EX: 2 });

        state.localUsage = 0;
        state.lastSyncTime = now;
      }
    }

    await pipeline.exec();
  }

  private getOrCreateState(key: string, config: RateLimitConfig): LocalRateLimitState {
    let state = this.localStates.get(key);

    if (!state) {
      const rps = config.requestsPerSecond;
      const burstMultiplier = config.burstMultiplier || 5;

      state = {
        tokenBucket: {
          tokens: rps * burstMultiplier,
          lastRefillTime: process.hrtime.bigint(),
          bucketCapacity: rps,
          maxBurstCapacity: rps * burstMultiplier,
          refillRate: rps / 1000,
        },
        leakyBucket: {
          queue: [],
          maxQueueLength: config.maxQueueLength || 1000,
          maxWaitTime: config.maxWaitTime || 500,
          dripRate: 1000 / rps,
          lastDripTime: process.hrtime.bigint(),
          isDripping: false,
        },
        localUsage: 0,
        lastSyncTime: process.hrtime.bigint(),
      };

      this.localStates.set(key, state);
    }

    return state;
  }

  private refillTokenBucket(bucket: TokenBucket): void {
    const now = process.hrtime.bigint();
    const elapsedMs = Number(now - bucket.lastRefillTime) / 1000000;

    if (elapsedMs > 0) {
      const newTokens = elapsedMs * bucket.refillRate;
      bucket.tokens = Math.min(bucket.tokens + newTokens, bucket.maxBurstCapacity);
      bucket.lastRefillTime = now;

      if (bucket.tokens <= bucket.bucketCapacity * 1.5) {
        bucket.maxBurstCapacity = Math.max(
          bucket.bucketCapacity,
          bucket.maxBurstCapacity - 0.1 * bucket.bucketCapacity
        );
      }
    }
  }

  private async processLeakyBucket(bucket: LeakyBucket): Promise<void> {
    if (bucket.isDripping) return;

    bucket.isDripping = true;

    const drip = () => {
      const now = process.hrtime.bigint();
      const elapsedMs = Number(now - bucket.lastDripTime) / 1000000;

      if (elapsedMs >= bucket.dripRate && bucket.queue.length > 0) {
        const request = bucket.queue.shift();
        if (request) {
          request.resolve();
          bucket.lastDripTime = now;
        }
      }

      if (bucket.queue.length > 0) {
        setImmediate(drip);
      } else {
        bucket.isDripping = false;
      }
    };

    setImmediate(drip);
  }

  public middleware(config: RateLimitConfig) {
    const keyGenerator = config.keyGenerator || ((req: Request) => req.ip || 'anonymous');

    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      const key = keyGenerator(req);
      const state = this.getOrCreateState(key, config);

      this.refillTokenBucket(state.tokenBucket);

      if (state.tokenBucket.tokens >= 1) {
        state.tokenBucket.tokens -= 1;
        state.localUsage += 1;
        next();
        return;
      }

      if (state.leakyBucket.queue.length >= state.leakyBucket.maxQueueLength) {
        res.setHeader('X-RateLimit-Limit', config.requestsPerSecond);
        res.setHeader('X-RateLimit-Remaining', '0');
        res.setHeader('Retry-After', '1');
        res.status(429).json({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded',
        });
        return;
      }

      const queuePromise = new Promise<void>((resolve) => {
        state.leakyBucket.queue.push({
          resolve,
          timestamp: Date.now(),
        });
      });

      this.processLeakyBucket(state.leakyBucket);

      try {
        await Promise.race([
          queuePromise,
          new Promise<void>((_, reject) =>
            setTimeout(() => reject(new Error('Queue timeout')), state.leakyBucket.maxWaitTime)
          ),
        ]);

        state.localUsage += 1;
        next();
      } catch {
        res.setHeader('X-RateLimit-Limit', config.requestsPerSecond);
        res.setHeader('X-RateLimit-Remaining', '0');
        res.setHeader('Retry-After', '1');
        res.status(429).json({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded, queue timeout',
        });
      }
    };
  }

  public async atomicIncrWithExpire(key: string, ttl: number): Promise<number> {
    const result = await redisClient.eval(this.INCR_EXPIRE_LUA, {
      keys: [key],
      arguments: [ttl.toString()],
    });
    return result as number;
  }

  public getStats(): { activeKeys: number; nodeId: string } {
    return {
      activeKeys: this.localStates.size,
      nodeId: this.nodeId,
    };
  }

  public async shutdown(): Promise<void> {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    await this.syncWithRedis();
  }
}

export const rateLimitMiddlewareV2 = RateLimitMiddlewareV2.getInstance();
