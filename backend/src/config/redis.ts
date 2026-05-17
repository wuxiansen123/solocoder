import Redis from 'ioredis';
import { config } from './index';

const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password || undefined,
  db: config.redis.db,
  retryDelayOnFailover: 100,
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
});

redis.on('connect', () => {
  console.log('[Redis] 连接成功');
});

redis.on('error', (error) => {
  console.error('[Redis] 连接错误:', error.message);
});

export default redis;
