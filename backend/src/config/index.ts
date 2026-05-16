import dotenv from 'dotenv';

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),

  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'data_sync_platform',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    clientId: process.env.KAFKA_CLIENT_ID || 'data-sync-platform',
  },

  encryption: {
    key: process.env.ENCRYPTION_KEY || 'your-32-character-aes-256-key-here',
    iv: process.env.ENCRYPTION_IV || 'your-16-char-iv-here',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'your-jwt-secret-key-here',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },

  log: {
    level: process.env.LOG_LEVEL || 'info',
  },

  intervals: {
    healthCheck: parseInt(process.env.HEALTH_CHECK_INTERVAL || '60000', 10),
    alertCheck: parseInt(process.env.ALERT_CHECK_INTERVAL || '30000', 10),
  },
};
