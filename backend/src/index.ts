import 'reflect-metadata';
import * as express from 'express';
import * as cors from 'cors';
import * as helmet from 'helmet';
import * as morgan from 'morgan';
import { config } from './config';
import { initializeDatabase } from './config/database';
import { initializeRedis } from './config/redis';
import { logger } from './utils/logger';

import authRoutes from './routes/authRoutes';
import formRoutes from './routes/formRoutes';
import submissionRoutes from './routes/submissionRoutes';
import categoryRoutes from './routes/categoryRoutes';
import fileRoutes from './routes/fileRoutes';
import exportRoutes from './routes/exportRoutes';
import versionRoutes from './routes/versionRoutes';
import webhookRoutes from './routes/webhookRoutes';
import approvalRoutes from './routes/approvalRoutes';
import batchRoutes from './routes/batchRoutes';
import templateRoutes from './routes/templateRoutes';

const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/forms', formRoutes);
app.use('/api/v1/forms/:formId/submissions', submissionRoutes);
app.use('/api/v1/forms/:formId/exports', exportRoutes);
app.use('/api/v1/forms/:formId/versions', versionRoutes);
app.use('/api/v1/forms/:formId/webhooks', webhookRoutes);
app.use('/api/v1/forms/:formId/approvals', approvalRoutes);
app.use('/api/v1/forms/:formId/batch', batchRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/files', fileRoutes);
app.use('/api/v1/templates', templateRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    message: err.message || '服务器内部错误',
    error: config.nodeEnv === 'development' ? err.stack : undefined,
  });
});

const startServer = async () => {
  try {
    await initializeDatabase();
    await initializeRedis();

    app.listen(config.port, () => {
      logger.info(`Server is running on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;
