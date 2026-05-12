const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');

const config = require('./config');
const logger = require('./utils/logger');
const swaggerSpec = require('./config/swagger');
const { testConnection } = require('./config/database');
const { connectRedis } = require('./config/redis');
const { errorHandler, notFoundHandler } = require('./middleware');
const reminderScheduler = require('./services/reminderScheduler');
const statisticsScheduler = require('./services/statisticsScheduler');
const monitoringService = require('./services/monitoringService');
const { requestLogger, performanceMonitor } = require('./middleware/requestLogger');

const authRoutes = require('./routes/authRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const scheduleRoutes = require('./routes/scheduleRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const patientRoutes = require('./routes/patientRoutes');
const statsRoutes = require('./routes/statsRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const healthRoutes = require('./routes/healthRoutes');

const app = express();

monitoringService.init(app);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(requestLogger);
app.use(performanceMonitor);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    success: false,
    message: '请求过于频繁，请稍后再试'
  }
});

app.use('/api/', apiLimiter);

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: '服务运行正常',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

const apiPrefix = config.app.apiPrefix;

app.use(`${apiPrefix}/auth`, authRoutes);
app.use(`${apiPrefix}/departments`, departmentRoutes);
app.use(`${apiPrefix}/doctors`, doctorRoutes);
app.use(`${apiPrefix}/schedules`, scheduleRoutes);
app.use(`${apiPrefix}/appointments`, appointmentRoutes);
app.use(`${apiPrefix}/patients`, patientRoutes);
app.use(`${apiPrefix}/stats`, statsRoutes);
app.use(`${apiPrefix}/notifications`, notificationRoutes);
app.use(`${apiPrefix}`, healthRoutes);

process.on('unhandledRejection', (err) => {
  logger.error('未处理的 Promise 拒绝:', err);
  monitoringService.captureError(err, {
    tags: { type: 'unhandled_rejection' }
  });
});

process.on('uncaughtException', (err) => {
  logger.error('未捕获的异常:', err);
  monitoringService.captureError(err, {
    tags: { type: 'uncaught_exception' }
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async () => {
  try {
    await testConnection();
    await connectRedis();

    const server = app.listen(config.app.port, () => {
      logger.info(`🚀 服务器运行在端口 ${config.app.port}`);
      logger.info(`📖 Swagger 文档: http://localhost:${config.app.port}/api-docs`);
      logger.info(`🌐 API 前缀: ${apiPrefix}`);
    });

    reminderScheduler.start();
    statisticsScheduler.start();

    const gracefulShutdown = async () => {
      logger.info('正在关闭服务器...');
      
      server.close(() => {
        logger.info('HTTP 服务器已关闭');
        process.exit(0);
      });

      setTimeout(() => {
        logger.error('强制关闭服务器');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (error) {
    logger.error('服务器启动失败:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app;
