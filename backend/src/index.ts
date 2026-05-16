import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { config } from './config';
import sequelize from './config/database';
import { connectRedis } from './config/redis';
import healthCheckService from './services/HealthCheckService';
import alertService from './services/AlertService';
import taskManager from './services/TaskManager';
import dataSourceRoutes from './routes/dataSourceRoutes';
import syncTaskRoutes from './routes/syncTaskRoutes';
import monitorRoutes from './routes/monitorRoutes';
import dataQualityRoutes from './routes/dataQualityRoutes';
import logger from './utils/logger';
import SlaService from './services/SlaService';
import SyncTask from './models/SyncTask';
import cron from 'node-cron';

const app = express();

let slaCronTask: cron.ScheduledTask | null = null;
let dailySlaStatsTask: cron.ScheduledTask | null = null;

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/v1/data-sources', dataSourceRoutes);
app.use('/api/v1/sync-tasks', syncTaskRoutes);
app.use('/api/v1/monitor', monitorRoutes);
app.use('/api/v1/data-quality', dataQualityRoutes);

app.get('/health', (req, res) => {
  res.json({
    code: 0,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
    message: 'success',
  });
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(err.statusCode || 500).json({
    code: -1,
    message: err.message || 'Internal server error',
  });
});

async function startServer() {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established successfully');

    await connectRedis();
    logger.info('Redis connection established successfully');

    healthCheckService.start();
    alertService.start();

    // 启动SLA定时评估任务（每5分钟执行一次）
    slaCronTask = cron.schedule('*/5 * * * *', async () => {
      try {
        logger.info('Starting scheduled SLA evaluation');
        await SlaService.evaluateAllPolicies();
        logger.info('Scheduled SLA evaluation completed');
      } catch (error) {
        logger.error('Error in scheduled SLA evaluation:', error);
      }
    });
    logger.info('SLA scheduled evaluation started');

    // 每天凌晨生成SLA日报
    dailySlaStatsTask = cron.schedule('0 0 * * *', async () => {
      try {
        logger.info('Starting daily SLA stats generation');
        const allTasks = await SyncTask.findAll();
        for (const task of allTasks) {
          await SlaService.generateDailyStats(task.id, new Date());
        }
        logger.info('Daily SLA stats generation completed');
      } catch (error) {
        logger.error('Error generating daily SLA stats:', error);
      }
    });
    logger.info('Daily SLA stats scheduler started');

    app.listen(config.port, () => {
      logger.info(`Server is running on port ${config.port}`);
      logger.info(`Environment: ${config.env}`);
    });

    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully');
      taskManager.shutdown();
      healthCheckService.stop();
      alertService.stop();
      if (slaCronTask) slaCronTask.stop();
      if (dailySlaStatsTask) dailySlaStatsTask.stop();
      await sequelize.close();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT received, shutting down gracefully');
      taskManager.shutdown();
      healthCheckService.stop();
      alertService.stop();
      if (slaCronTask) slaCronTask.stop();
      if (dailySlaStatsTask) dailySlaStatsTask.stop();
      await sequelize.close();
      process.exit(0);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

export default app;
