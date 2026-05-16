import { createClient } from 'redis';
import { config } from './index';

const redisClient = createClient({
  url: `redis://${config.redis.host}:${config.redis.port}`,
  password: config.redis.password,
  database: config.redis.db,
});

redisClient.on('error', (err) => console.error('Redis Client Error', err));
redisClient.on('connect', () => console.log('Redis connected successfully'));

export const connectRedis = async () => {
  await redisClient.connect();
};

export default redisClient;
