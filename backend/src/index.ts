import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import path from 'path';
import fs from 'fs';
import { Server } from 'socket.io';
import config from './config';
import { testConnection } from './config/database';
import logger from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { setupAssociations } from './models';
import { setupLiveChat } from './websocket/liveChat';
import { setupBatchAssignment } from './websocket/batchAssignment';
import { batchAssignmentService } from './services/BatchAssignmentService';

import authRoutes from './routes/authRoutes';
import courseRoutes from './routes/courseRoutes';
import trainingPlanRoutes from './routes/trainingPlanRoutes';
import learningRoutes from './routes/learningRoutes';
import examRoutes from './routes/examRoutes';
import certificateRoutes from './routes/certificateRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import discussionsRoutes from './routes/discussions';
import assignmentsRoutes from './routes/assignments';
import liveRoutes from './routes/live';
import evaluationsRoutes from './routes/evaluations';
import skillsRoutes from './routes/skills';

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: config.clientUrl || '*',
    credentials: true,
  },
  path: '/socket.io',
});

setupLiveChat(io);
setupBatchAssignment(io);
batchAssignmentService.setIO(io);

app.use(helmet({
  contentSecurityPolicy: false,
}));

app.use(cors({
  origin: config.clientUrl || '*',
  credentials: true,
}));

app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.mkdirSync(path.join(uploadsDir, 'certificates'), { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

app.get('/health', (req, res) => {
  res.json({
    code: 0,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
    },
    message: 'Service is running',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/training-plans', trainingPlanRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/discussions', discussionsRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/live', liveRoutes);
app.use('/api/evaluations', evaluationsRoutes);
app.use('/api/skills', skillsRoutes);

app.use(errorHandler);

app.use('*', (req, res) => {
  res.status(404).json({
    code: 404,
    message: 'Route not found',
  });
});

const startServer = async () => {
  try {
    await testConnection();
    logger.info('Database connection established successfully');

    setupAssociations();
    logger.info('Model associations setup completed');

    const port = config.port || 3000;
    server.listen(port, () => {
      logger.info(`Server running on port ${port} (${config.nodeEnv})`);
      logger.info(`WebSocket server initialized on path /socket.io`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export { app, server, io };
