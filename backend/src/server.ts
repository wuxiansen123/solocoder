import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import sequelize from './config/database';
import redisClient from './config/redis';
import apiRoutes from './routes/api';
import { gatewayAuthMiddleware } from './middleware/gatewayAuth.middleware';
import { gatewayMiddlewareV2 } from './middleware/gateway.middleware.v2';
import { routeCacheServiceV2 } from './services/RouteCacheServiceV2';
import { metricsService } from './services/MetricsService';
import { CanaryService } from './services/CanaryService';
import { ServiceDiscovery } from './services/ServiceDiscovery';
import { ConnectionWarmer } from './services/ConnectionWarmer';
import { TracingService } from './services/TracingService';
import { rateLimitMiddlewareV2 } from './middleware/rateLimit.middleware.v2';
import { performanceTestService } from './services/PerformanceTestService';
import Route from './models/Route';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const USE_V2_ARCHITECTURE = process.env.USE_V2_ARCHITECTURE !== 'false';

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', metricsService.getContentType());
  res.end(await metricsService.getMetrics());
});

app.get('/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    await redisClient.ping();
    const routeStats = USE_V2_ARCHITECTURE ? routeCacheServiceV2.getStats() : null;
    const rateLimitStats = USE_V2_ARCHITECTURE ? rateLimitMiddlewareV2.getStats() : null;

    res.json({
      status: 'healthy',
      architecture: USE_V2_ARCHITECTURE ? 'v2' : 'v1',
      services: { database: 'connected', redis: 'connected' },
      routeStats,
      rateLimitStats,
    });
  } catch (error) {
    res.status(503).json({ status: 'unhealthy', error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

app.get('/api/v1/performance-test', async (req, res) => {
  try {
    await performanceTestService.runAllTests();
    res.json({ message: 'Performance tests completed successfully' });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

app.use('/api/v1', apiRoutes);

app.use(gatewayAuthMiddleware);

app.use(gatewayMiddlewareV2);

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log('Database connected successfully');

    await sequelize.sync({ alter: process.env.NODE_ENV === 'development' });
    console.log('Database models synchronized');

    await redisClient.connect();
    console.log('Redis connected successfully');

    if (USE_V2_ARCHITECTURE) {
      await routeCacheServiceV2.initialize();
      console.log('V2 Route Cache Service initialized');
    }

    await CanaryService.loadRules();
    console.log('Canary rules loaded');

    await ServiceDiscovery.syncAllRegistries();
    console.log('Service discovery initialized');

    TracingService.initialize();
    console.log('Tracing service initialized');

    CanaryService.startAutoRollbackMonitor();
    ServiceDiscovery.startSyncScheduler();
    ConnectionWarmer.startWarmupScheduler();

    app.listen(PORT, () => {
      console.log(`API Gateway server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`Architecture: ${USE_V2_ARCHITECTURE ? 'v2 (High Performance)' : 'v1'}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
      console.log(`Metrics: http://localhost:${PORT}/metrics`);
      console.log(`Admin API: http://localhost:${PORT}/api/v1`);
      console.log(`Performance test: http://localhost:${PORT}/api/v1/performance-test`);
      console.log(`Canary auto-rollback monitor: started`);
      console.log(`Service discovery scheduler: started`);
      console.log(`Connection warmup scheduler: started`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
