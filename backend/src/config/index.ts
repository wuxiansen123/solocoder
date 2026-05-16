import dotenv from 'dotenv';

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development'
  },
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'im_platform',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres'
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || '',
    db: parseInt(process.env.REDIS_DB || '0', 10)
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  },
  elasticsearch: {
    node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
    username: process.env.ELASTICSEARCH_USERNAME || 'elastic',
    password: process.env.ELASTICSEARCH_PASSWORD || ''
  },
  file: {
    uploadPath: process.env.FILE_UPLOAD_PATH || './uploads',
    maxSize: parseInt(process.env.MAX_FILE_SIZE || '524288000', 10),
    allowedTypes: (process.env.ALLOWED_FILE_TYPES || '').split(',')
  },
  message: {
    retentionDays: parseInt(process.env.MESSAGE_RETENTION_DAYS || '180', 10),
    offlineLimit: parseInt(process.env.OFFLINE_MESSAGE_LIMIT || '100', 10),
    maxGroupCreate: parseInt(process.env.MAX_GROUP_CREATE || '50', 10)
  },
  encryption: {
    key: process.env.ENCRYPTION_KEY || 'your-32-byte-encryption-key-here-123',
    iv: process.env.ENCRYPTION_IV || 'your-16-byte-iv-here'
  },
  snowflake: {
    machineId: parseInt(process.env.SNOWFLAKE_MACHINE_ID || '1', 10),
    datacenterId: parseInt(process.env.SNOWFLAKE_DATACENTER_ID || '1', 10)
  }
};