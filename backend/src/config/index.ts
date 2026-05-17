import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    username: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
    database: process.env.POSTGRES_DB || 'user_behavior_analytics',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || '',
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    clientId: process.env.KAFKA_CLIENT_ID || 'user-behavior-analytics',
    groupId: process.env.KAFKA_GROUP_ID || 'event-consumers',
    topic: process.env.KAFKA_TOPIC || 'user_events',
  },

  clickhouse: {
    host: process.env.CLICKHOUSE_HOST || 'http://localhost',
    port: parseInt(process.env.CLICKHOUSE_PORT || '8123', 10),
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DATABASE || 'user_behavior_analytics',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-here',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  limits: {
    maxBatchSize: parseInt(process.env.MAX_BATCH_SIZE || '1000', 10),
    maxEventSize: parseInt(process.env.MAX_EVENT_SIZE || '65536', 10),
    consumerBatchSize: parseInt(process.env.CONSUMER_BATCH_SIZE || '5000', 10),
  },

  sequelize: {
    Op: require('sequelize').Op,
  },
};
