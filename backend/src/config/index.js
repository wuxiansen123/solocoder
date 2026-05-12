require('dotenv').config();

module.exports = {
  app: {
    port: parseInt(process.env.PORT, 10) || 3000,
    env: process.env.NODE_ENV || 'development',
    apiPrefix: '/api/v1'
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'default_secret_key_change_this',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'medical_appointment',
    dialect: 'mysql',
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    logging: process.env.NODE_ENV === 'development' ? console.log : false
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || null,
    db: parseInt(process.env.REDIS_DB, 10) || 0
  },
  sms: {
    provider: process.env.SMS_PROVIDER || 'aliyun',
    accessKeyId: process.env.SMS_ACCESS_KEY_ID || '',
    accessKeySecret: process.env.SMS_ACCESS_KEY_SECRET || '',
    signName: process.env.SMS_SIGN_NAME || '医疗预约系统',
    templateCode: process.env.SMS_TEMPLATE_CODE || '',
    endpoint: process.env.SMS_ENDPOINT || 'dysmsapi.aliyuncs.com'
  },
  push: {
    provider: process.env.PUSH_PROVIDER || 'jpush',
    jpush: {
      appKey: process.env.JPUSH_APP_KEY || '',
      masterSecret: process.env.JPUSH_MASTER_SECRET || ''
    },
    getui: {
      appId: process.env.GETUI_APP_ID || '',
      appKey: process.env.GETUI_APP_KEY || '',
      masterSecret: process.env.GETUI_MASTER_SECRET || ''
    },
    apns: {
      p8Path: process.env.APNS_P8_PATH || '',
      keyId: process.env.APNS_KEY_ID || '',
      teamId: process.env.APNS_TEAM_ID || '',
      topic: process.env.APNS_TOPIC || '',
      production: process.env.APNS_PRODUCTION === 'true'
    },
    fcm: {
      serverKey: process.env.FCM_SERVER_KEY || ''
    }
  },
  queue: {
    provider: process.env.QUEUE_PROVIDER || 'redis',
    rabbitmq: {
      url: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
      notificationQueue: process.env.RABBITMQ_NOTIFICATION_QUEUE || 'notifications'
    },
    redis: {
      notificationQueue: process.env.REDIS_NOTIFICATION_QUEUE || 'queue:notifications',
      retryQueue: process.env.REDIS_RETRY_QUEUE || 'queue:notifications:retry'
    }
  },
  notification: {
    defaultReminderMinutes: {
      dayBefore: parseInt(process.env.DAY_BEFORE_REMINDER_MINUTES, 10) || 1440,
      hourBefore: parseInt(process.env.HOUR_BEFORE_REMINDER_MINUTES, 10) || 60
    },
    maxRetryCount: parseInt(process.env.NOTIFICATION_MAX_RETRY, 10) || 3,
    retryDelayMinutes: parseInt(process.env.NOTIFICATION_RETRY_DELAY, 10) || 5,
    batchSize: parseInt(process.env.NOTIFICATION_BATCH_SIZE, 10) || 100
  },
  email: {
    provider: process.env.EMAIL_PROVIDER || 'smtp',
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || '',
      password: process.env.SMTP_PASSWORD || '',
      from: process.env.SMTP_FROM || 'no-reply@medical-appointment.com'
    }
  },
  log: {
    level: process.env.LOG_LEVEL || 'info'
  }
};
