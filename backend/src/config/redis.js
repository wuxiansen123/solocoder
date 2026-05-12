const redis = require('redis');
const config = require('./index');

const client = redis.createClient({
  socket: {
    host: config.redis.host,
    port: config.redis.port
  },
  password: config.redis.password || undefined,
  database: config.redis.db
});

client.on('error', (err) => {
  console.error('Redis 连接错误:', err);
});

client.on('connect', () => {
  console.log('Redis 连接成功');
});

const connectRedis = async () => {
  try {
    await client.connect();
  } catch (error) {
    console.error('Redis 连接失败:', error);
  }
};

const setCache = async (key, value, expirationSeconds = 3600) => {
  try {
    const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
    await client.set(key, stringValue, { EX: expirationSeconds });
  } catch (error) {
    console.error('设置缓存失败:', error);
  }
};

const getCache = async (key) => {
  try {
    const value = await client.get(key);
    if (!value) return null;
    
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  } catch (error) {
    console.error('获取缓存失败:', error);
    return null;
  }
};

const deleteCache = async (key) => {
  try {
    await client.del(key);
  } catch (error) {
    console.error('删除缓存失败:', error);
  }
};

module.exports = {
  client,
  connectRedis,
  setCache,
  getCache,
  deleteCache
};
