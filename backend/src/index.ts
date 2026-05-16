import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import { connectDatabase } from './config/database';
import { connectRedis } from './config/redis';
import { webSocketService } from './services/WebSocketService';

import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import departmentRoutes from './routes/departmentRoutes';
import conversationRoutes from './routes/conversationRoutes';
import groupRoutes from './routes/groupRoutes';
import messageRoutes from './routes/messageRoutes';
import fileRoutes from './routes/fileRoutes';
import openApiRoutes from './routes/api';

const app = express();
const server = http.createServer(app);

app.use(helmet());
app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/open', openApiRoutes);

app.get('/api/health', (req, res) => {
  res.json({ code: 0, message: 'OK', timestamp: new Date().toISOString() });
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('服务器错误:', err);
  res.status(500).json({ code: 500, message: '服务器内部错误' });
});

const startServer = async () => {
  try {
    await connectDatabase();
    console.log('数据库连接成功');
    
    await connectRedis();
    console.log('Redis连接成功');
    
    webSocketService.initialize(server);
    console.log('WebSocket服务初始化成功');
    
    const port = config.server.port || 3000;
    server.listen(port, () => {
      console.log(`服务器运行在 http://localhost:${port}`);
      console.log(`WebSocket服务运行在 ws://localhost:${port}/ws`);
    });
  } catch (error) {
    console.error('服务器启动失败:', error);
    process.exit(1);
  }
};

startServer();