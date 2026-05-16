import Redis from 'ioredis';
import { config } from './index';

const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password || undefined,
  db: config.redis.db,
  retryStrategy: (times: number) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  }
});

redis.on('connect', () => {
  console.log('Redis connection has been established successfully.');
});

redis.on('error', (error) => {
  console.error('Redis connection error:', error);
});

export const connectRedis = async (): Promise<void> => {
  return new Promise((resolve, reject) => {
    redis.on('connect', resolve);
    redis.on('error', reject);
  });
};

export { redis };
export default redis;