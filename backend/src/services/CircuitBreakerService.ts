import redisClient from '../config/redis';

export interface CircuitBreakerConfig {
  enabled: boolean;
  errorThreshold: number;
  halfOpenAfterMs: number;
}

type CircuitState = 'closed' | 'open' | 'half_open';

export class CircuitBreakerService {
  private static readonly STATE_KEY_PREFIX = 'circuitbreaker:';
  private static readonly ERROR_COUNT_KEY_PREFIX = 'circuitbreaker:errors:';
  private static readonly REQUEST_COUNT_KEY_PREFIX = 'circuitbreaker:requests:';

  static async checkCircuitState(
    routeId: string,
    config: CircuitBreakerConfig
  ): Promise<{ allowed: boolean; state: CircuitState }> {
    if (!config.enabled) {
      return { allowed: true, state: 'closed' };
    }

    const stateKey = `${this.STATE_KEY_PREFIX}${routeId}`;
    const currentState = (await redisClient.get(stateKey)) as CircuitState || 'closed';

    if (currentState === 'open') {
      const openTime = await redisClient.get(`${stateKey}:time`);
      if (openTime && Date.now() - parseInt(openTime) >= config.halfOpenAfterMs) {
        await redisClient.set(stateKey, 'half_open');
        return { allowed: true, state: 'half_open' };
      }
      return { allowed: false, state: 'open' };
    }

    return { allowed: true, state: currentState };
  }

  static async recordSuccess(routeId: string): Promise<void> {
    const stateKey = `${this.STATE_KEY_PREFIX}${routeId}`;
    const state = await redisClient.get(stateKey);

    if (state === 'half_open') {
      await redisClient.set(stateKey, 'closed');
      await this.resetCounters(routeId);
    }
  }

  static async recordError(
    routeId: string,
    config: CircuitBreakerConfig
  ): Promise<void> {
    if (!config.enabled) return;

    const stateKey = `${this.STATE_KEY_PREFIX}${routeId}`;
    const errorCountKey = `${this.ERROR_COUNT_KEY_PREFIX}${routeId}`;
    const requestCountKey = `${this.REQUEST_COUNT_KEY_PREFIX}${routeId}`;

    const pipeline = redisClient.multi();
    pipeline.incr(errorCountKey);
    pipeline.incr(requestCountKey);
    pipeline.expire(errorCountKey, 60);
    pipeline.expire(requestCountKey, 60);

    const results = await pipeline.exec() as any[];
    const errorCount = results[0] as number;
    const requestCount = results[1] as number;

    const errorRate = (errorCount / requestCount) * 100;

    if (errorRate >= config.errorThreshold) {
      await redisClient.set(stateKey, 'open');
      await redisClient.set(`${stateKey}:time`, Date.now().toString());
    }
  }

  static async recordRequest(routeId: string): Promise<void> {
    const requestCountKey = `${this.REQUEST_COUNT_KEY_PREFIX}${routeId}`;
    await redisClient.incr(requestCountKey);
    await redisClient.expire(requestCountKey, 60);
  }

  private static async resetCounters(routeId: string): Promise<void> {
    const errorCountKey = `${this.ERROR_COUNT_KEY_PREFIX}${routeId}`;
    const requestCountKey = `${this.REQUEST_COUNT_KEY_PREFIX}${routeId}`;
    await redisClient.del(errorCountKey);
    await redisClient.del(requestCountKey);
  }

  static async resetCircuit(routeId: string): Promise<void> {
    const stateKey = `${this.STATE_KEY_PREFIX}${routeId}`;
    await redisClient.del(stateKey);
    await redisClient.del(`${stateKey}:time`);
    await this.resetCounters(routeId);
  }
}
