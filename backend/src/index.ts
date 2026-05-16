import express from 'express';
import cors from 'cors';
import { config } from './config';
import sequelize from './config/database';
import redis from './config/redis';
import authRoutes from './routes/authRoutes';
import appRoutes from './routes/appRoutes';
import environmentRoutes from './routes/environmentRoutes';
import configItemRoutes from './routes/configItemRoutes';
import releaseRoutes from './routes/releaseRoutes';
import pollRoutes from './routes/pollRoutes';
import auditLogRoutes from './routes/auditLogRoutes';
import syncRoutes from './routes/syncRoutes';
import webhookRoutes from './routes/webhookRoutes';
import templateRoutes from './routes/templateRoutes';
import driftRoutes from './routes/driftRoutes';
import k8sRoutes from './routes/k8sRoutes';
import dependencyRoutes from './routes/dependencyRoutes';
import performanceRoutes from './routes/performanceRoutes';
import MultiLayerConfigCache from './services/MultiLayerConfigCache';
import LongPollChannelPool from './services/LongPollChannelPool';
import ReleaseTransactionManager from './services/ReleaseTransactionManager';
import { performanceMonitor } from './services/PerformanceMonitor';
import logger from './utils/logger';

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const configCache = new MultiLayerConfigCache(redis);
const longPollChannelPool = new LongPollChannelPool(redis, {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
});
const releaseTransactionManager = new ReleaseTransactionManager();

app.use((req, res, next) => {
  (req as any).configCache = configCache;
  (req as any).longPollChannelPool = longPollChannelPool;
  (req as any).releaseTransactionManager = releaseTransactionManager;
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/apps', appRoutes);
app.use('/api', environmentRoutes);
app.use('/api', configItemRoutes);
app.use('/api', releaseRoutes);
app.use('/api', pollRoutes);
app.use('/api', auditLogRoutes);
app.use('/api', syncRoutes);
app.use('/api', webhookRoutes);
app.use('/api', templateRoutes);
app.use('/api', driftRoutes);
app.use('/api', k8sRoutes);
app.use('/api', dependencyRoutes);
app.use('/api', performanceRoutes);

app.get('/health', (req, res) => {
  const channelCount = longPollChannelPool.getChannelCount();
  const pendingRequests = longPollChannelPool.getTotalPendingRequests();
  const cacheHitRate = configCache.getCacheHitRate('metrics:merged_config');

  res.json({
    code: 0,
    message: 'OK',
    data: {
      timestamp: new Date().toISOString(),
      channels: channelCount,
      pendingRequests,
      cacheHitRate: (cacheHitRate * 100).toFixed(2) + '%',
    },
  });
});

app.get('/api/metrics', (req, res) => {
  const channelStats = longPollChannelPool.getChannelStats();
  const cacheMetrics = {
    hitRate: configCache.getCacheHitRate('metrics:merged_config'),
    localCacheSize: configCache.getLocalCacheSize(),
  };
  const performanceMetrics = performanceMonitor.getAllMetrics();

  res.json({
    code: 0,
    data: {
      channels: channelStats,
      cache: cacheMetrics,
      performance: performanceMetrics,
    },
    message: 'success',
  });
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Request error:', err);
  res.status(500).json({
    code: 500,
    message: err.message || 'Internal server error',
    data: null,
  });
});

async function startServer() {
  try {
    await sequelize.authenticate();
    logger.info('Database connected successfully');

    await redis.ping();
    logger.info('Redis connected successfully');

    app.listen(config.port, () => {
      logger.info(`Config Center server running on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
      logger.info('✅ Multi-layer cache enabled');
      logger.info('✅ Long poll channel pool enabled');
      logger.info('✅ Release transaction manager enabled');
      logger.info('✅ Performance monitoring enabled');
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down...');
  longPollChannelPool.shutdown();
  performanceMonitor.shutdown();
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down...');
  longPollChannelPool.shutdown();
  performanceMonitor.shutdown();
  process.exit(0);
});

startServer();

export { configCache, longPollChannelPool, releaseTransactionManager };
export default app;
