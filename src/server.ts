import express from 'express';
import http from 'http';
import cors from 'cors';
import sequelize from './config/database';
import { initializeElasticsearch } from './services/elasticsearch.service';
import kafkaConsumerService from './services/kafkaConsumer.service';
import webSocketService from './services/websocket.service';
import { initializeBuiltinRules } from './controllers/parseRule.controller';
import { evaluateAlertRules, checkEscalations } from './controllers/alert.controller';
import { runScheduledAnomalyDetection } from './controllers/anomaly.controller';
import { executeArchiveJob } from './controllers/archive.controller';

import logsRoutes from './routes/logs.routes';
import parseRulesRoutes from './routes/parseRules.routes';
import alertsRoutes from './routes/alerts.routes';
import agentsRoutes from './routes/agents.routes';
import anomalyRoutes from './routes/anomaly.routes';
import dashboardsRoutes from './routes/dashboards.routes';
import archivesRoutes from './routes/archives.routes';
import clustersRoutes from './routes/clusters.routes';

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/v2/logs', logsRoutes);
app.use('/api/v2/parse-rules', parseRulesRoutes);
app.use('/api/v2/alerts', alertsRoutes);
app.use('/api/v1/agents', agentsRoutes);
app.use('/api/v2/anomaly', anomalyRoutes);
app.use('/api/v2/dashboards', dashboardsRoutes);
app.use('/api/v2/archives', archivesRoutes);
app.use('/api/v2/clusters', clustersRoutes);

server.on('upgrade', (request, socket, head) => {
  if (request.url === '/ws/logs/realtime') {
    webSocketService.getServer().handleUpgrade(request, socket, head, (ws) => {
      webSocketService.getServer().emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

const startServer = async () => {
  try {
    console.log('Starting Distributed Log Platform...');

    await sequelize.authenticate();
    console.log('Database connected successfully');

    await sequelize.sync({ alter: false });
    console.log('Database models synchronized');

    await initializeElasticsearch();

    await initializeBuiltinRules();

    await kafkaConsumerService.start();

    setInterval(evaluateAlertRules, 60000);
    setInterval(checkEscalations, 60000);
    setInterval(runScheduledAnomalyDetection, 300000);
    setInterval(executeArchiveJob, 3600000);

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
      console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws/logs/realtime`);
    });

    process.on('SIGTERM', async () => {
      console.log('SIGTERM received, shutting down gracefully...');
      await kafkaConsumerService.stop();
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', async () => {
      console.log('SIGINT received, shutting down gracefully...');
      await kafkaConsumerService.stop();
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
