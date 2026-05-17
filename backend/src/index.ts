import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import responseTime from 'response-time';
import { config } from './config';
import sequelize from './config/database';
import redis from './config/redis';
import { errorHandler, notFoundHandler, apiLimiter } from './middleware';
import { Logger } from './utils/logger';

import authRoutes from './routes/authRoutes';
import eventRoutes from './routes/eventRoutes';
import userRoutes from './routes/userRoutes';
import funnelRoutes from './routes/funnelRoutes';
import retentionRoutes from './routes/retentionRoutes';
import cohortRoutes from './routes/cohortRoutes';
import sessionRoutes from './routes/sessionRoutes';
import pathRoutes from './routes/pathRoutes';
import metricRoutes from './routes/metricRoutes';
import experimentRoutes from './routes/experimentRoutes';
import exportRoutes from './routes/exportRoutes';

const app = express();

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(responseTime());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  Logger.info(`[${req.method}] ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });
  next();
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.use('/api/auth', apiLimiter, authRoutes);
app.use('/api/v1/events', apiLimiter, eventRoutes);
app.use('/api/v2/users', apiLimiter, userRoutes);
app.use('/api/v2/funnels', apiLimiter, funnelRoutes);
app.use('/api/v2/retention', apiLimiter, retentionRoutes);
app.use('/api/v2/cohorts', apiLimiter, cohortRoutes);
app.use('/api/v2/sessions', apiLimiter, sessionRoutes);
app.use('/api/v2/paths', apiLimiter, pathRoutes);
app.use('/api/v2/metrics', apiLimiter, metricRoutes);
app.use('/api/v2/experiments', apiLimiter, experimentRoutes);
app.use('/api/v2/exports', apiLimiter, exportRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer(): Promise<void> {
  try {
    await sequelize.authenticate();
    Logger.info('[Server] PostgreSQL数据库连接成功');

    await redis.ping();
    Logger.info('[Server] Redis连接成功');

    app.listen(config.port, () => {
      Logger.info(`[Server] 服务器运行在端口 ${config.port}`);
      Logger.info(`[Server] 环境: ${config.nodeEnv}`);
    });
  } catch (error) {
    Logger.error('[Server] 启动服务器失败', error);
    process.exit(1);
  }
}

process.on('SIGTERM', async () => {
  Logger.info('[Server] 收到SIGTERM信号，正在关闭...');
  await sequelize.close();
  await redis.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  Logger.info('[Server] 收到SIGINT信号，正在关闭...');
  await sequelize.close();
  await redis.quit();
  process.exit(0);
});

process.on('uncaughtException', (error) => {
  Logger.error('[Server] 未捕获的异常', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  Logger.error('[Server] 未处理的Promise拒绝', { reason, promise });
  process.exit(1);
});

startServer();

export default app;
