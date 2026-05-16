import { Redis } from 'ioredis';
import { Environment, ConfigItem, sequelize } from '../models';
import logger from '../utils/logger';

const CACHE_KEY_PREFIX = 'config:merged';
const CACHE_TTL = 300;
const BASELINE_VERSION_KEY = 'config:baseline_version';

interface CacheMetrics {
  hitCount: number;
  missCount: number;
  totalLatencyMs: number;
}

export class MultiLayerConfigCache {
  private redis: Redis;
  private metrics: Map<string, CacheMetrics>;
  private localCache: Map<string, { value: any; timestamp: number; ttl: number }>;
  private localCacheMaxSize: number = 1000;
  private localCacheTTL: number = 30000;

  constructor(redis: Redis) {
    this.redis = redis;
    this.metrics = new Map();
    this.localCache = new Map();
  }

  private getCacheKey(appId: string, envId: string): string {
    return `${CACHE_KEY_PREFIX}:${appId}:${envId}`;
  }

  private getMetricsKey(cacheType: string): string {
    return `metrics:${cacheType}`;
  }

  async getMergedConfig(appId: string, envId: string): Promise<Record<string, any>> {
    const startTime = Date.now();
    const cacheKey = this.getCacheKey(appId, envId);
    const metricsKey = this.getMetricsKey('merged_config');

    const localCached = this.localCache.get(cacheKey);
    if (localCached && Date.now() - localCached.timestamp < localCached.ttl) {
      this.recordHit(metricsKey, startTime);
      logger.debug(`[MultiLayerConfigCache] Local cache hit for ${cacheKey}`);
      return localCached.value;
    }

    const redisCached = await this.redis.get(cacheKey);
    if (redisCached) {
      this.recordHit(metricsKey, startTime);
      logger.debug(`[MultiLayerConfigCache] Redis cache hit for ${cacheKey}`);
      const config = JSON.parse(redisCached);
      this.localCache.set(cacheKey, { value: config, timestamp: Date.now(), ttl: this.localCacheTTL });
      return config;
    }

    this.recordMiss(metricsKey, startTime);
    logger.debug(`[MultiLayerConfigCache] Cache miss for ${cacheKey}, computing merge...`);

    const mergedConfig = await this.computeMergedConfig(appId, envId);

    await this.redis.setex(cacheKey, CACHE_TTL, JSON.stringify(mergedConfig));
    this.localCache.set(cacheKey, { value: mergedConfig, timestamp: Date.now(), ttl: this.localCacheTTL });
    this.evictLocalCacheIfNeeded();

    return mergedConfig;
  }

  private async computeMergedConfig(appId: string, envId: string): Promise<Record<string, any>> {
    const envChain = await this.getEnvironmentChain(envId);
    const mergedConfig: Map<string, any> = new Map();

    for (const env of envChain) {
      const configs = await ConfigItem.findAll({
        where: { app_id: appId, env_id: env.id },
        attributes: ['key', 'value', 'value_type', 'is_sensitive'],
      });

      for (const config of configs) {
        let value: any = config.value;
        if (config.value_type === 'int' || config.value_type === 'float') {
          value = Number(value);
        } else if (config.value_type === 'bool') {
          value = value === 'true';
        } else if (config.value_type === 'json') {
          try {
            value = JSON.parse(value);
          } catch (e) {
            value = config.value;
          }
        }
        mergedConfig.set(config.key, value);
      }
    }

    return Object.fromEntries(mergedConfig);
  }

  private async getEnvironmentChain(envId: string): Promise<Environment[]> {
    const chain: Environment[] = [];
    let currentEnvId = envId;
    const visited = new Set<string>();

    while (currentEnvId && !visited.has(currentEnvId)) {
      visited.add(currentEnvId);
      const env = await Environment.findByPk(currentEnvId);
      if (!env) break;
      chain.unshift(env);
      currentEnvId = env.parent_env_id;
    }

    return chain;
  }

  async invalidateCache(appId: string, envId: string): Promise<void> {
    const cacheKey = this.getCacheKey(appId, envId);
    this.localCache.delete(cacheKey);
    await this.redis.del(cacheKey);
    logger.info(`[MultiLayerConfigCache] Invalidated cache for ${cacheKey}`);
  }

  async invalidateDownstreamCaches(appId: string, envId: string): Promise<void> {
    const allEnvs = await Environment.findAll({ where: { app_id: appId } });
    const downstreamEnvs = this.findDownstreamEnvs(envId, allEnvs);

    for (const downstreamEnvId of downstreamEnvs) {
      await this.invalidateCache(appId, downstreamEnvId);
    }
  }

  private findDownstreamEnvs(ancestorEnvId: string, allEnvs: Environment[]): string[] {
    const downstream: string[] = [];
    const findChildren = (parentId: string) => {
      const children = allEnvs.filter(e => e.parent_env_id === parentId);
      for (const child of children) {
        downstream.push(child.id);
        findChildren(child.id);
      }
    };
    findChildren(ancestorEnvId);
    return downstream;
  }

  private recordHit(metricsKey: string, startTime: number): void {
    const latency = Date.now() - startTime;
    if (!this.metrics.has(metricsKey)) {
      this.metrics.set(metricsKey, { hitCount: 0, missCount: 0, totalLatencyMs: 0 });
    }
    const metrics = this.metrics.get(metricsKey)!;
    metrics.hitCount++;
    metrics.totalLatencyMs += latency;
  }

  private recordMiss(metricsKey: string, startTime: number): void {
    const latency = Date.now() - startTime;
    if (!this.metrics.has(metricsKey)) {
      this.metrics.set(metricsKey, { hitCount: 0, missCount: 0, totalLatencyMs: 0 });
    }
    const metrics = this.metrics.get(metricsKey)!;
    metrics.missCount++;
    metrics.totalLatencyMs += latency;
  }

  getMetrics(metricsKey: string): CacheMetrics | undefined {
    return this.metrics.get(metricsKey);
  }

  getCacheHitRate(metricsKey: string): number {
    const metrics = this.metrics.get(metricsKey);
    if (!metrics) return 0;
    const total = metrics.hitCount + metrics.missCount;
    return total > 0 ? metrics.hitCount / total : 0;
  }

  private evictLocalCacheIfNeeded(): void {
    if (this.localCache.size > this.localCacheMaxSize) {
      const keysToDelete = Array.from(this.localCache.keys()).slice(0, this.localCache.size - this.localCacheMaxSize);
      for (const key of keysToDelete) {
        this.localCache.delete(key);
      }
      logger.info(`[MultiLayerConfigCache] Evicted ${keysToDelete.length} entries from local cache`);
    }
  }

  async preloadAllEnvironments(appId: string): Promise<void> {
    const envs = await Environment.findAll({ where: { app_id: appId } });
    logger.info(`[MultiLayerConfigCache] Preloading ${envs.length} environments for app ${appId}`);

    for (const env of envs) {
      await this.getMergedConfig(appId, env.id);
    }
  }

  async getRedisMemoryUsage(): Promise<number> {
    const info = await this.redis.info('memory');
    const match = info.match(/used_memory:(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  getLocalCacheSize(): number {
    return this.localCache.size;
  }
}

export default MultiLayerConfigCache;