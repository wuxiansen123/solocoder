import fs from 'fs';
import path from 'path';
import { CheckpointManager } from './CheckpointManager';
import { FileCollector } from './FileCollector';
import { BatchSender } from './BatchSender';
import { HeartbeatReporter } from './HeartbeatReporter';
import { AgentConfig, CollectTask } from './types';

class LogAgent {
  private config: AgentConfig;
  private checkpointManager: CheckpointManager;
  private batchSender: BatchSender;
  private heartbeatReporter: HeartbeatReporter;
  private collectors: Map<string, FileCollector> = new Map();
  private isRunning: boolean = false;

  constructor() {
    this.config = this.loadConfig();
    this.checkpointManager = new CheckpointManager(this.config.checkpointPath);
    this.batchSender = new BatchSender(
      this.config.kafka.brokers,
      this.config.kafka.clientId,
      this.config.batch.size,
      this.config.batch.timeout
    );
    this.heartbeatReporter = new HeartbeatReporter(
      this.config.agentId,
      this.config.api.baseUrl,
      this.config.api.heartbeatInterval
    );
  }

  private loadConfig(): AgentConfig {
    const configPath = path.join(__dirname, 'config', 'config.json');
    const configData = fs.readFileSync(configPath, 'utf8');
    return JSON.parse(configData) as AgentConfig;
  }

  private getCollectTasks(): CollectTask[] {
    return [
      {
        id: 'task-app-logs',
        name: 'Application Logs',
        type: 'file',
        pathPattern: '/var/log/app/*.log',
        kafkaTopic: 'logs-application',
        enabled: true
      },
      {
        id: 'task-nginx-logs',
        name: 'Nginx Logs',
        type: 'file',
        pathPattern: '/var/log/nginx/*.log',
        kafkaTopic: 'logs-nginx',
        enabled: true
      }
    ];
  }

  public async start() {
    console.log('Starting Log Agent...');

    await this.batchSender.connect();
    this.heartbeatReporter.start();

    const tasks = this.getCollectTasks();
    this.heartbeatReporter.setTaskCount(tasks.length);

    for (const task of tasks) {
      if (!task.enabled) continue;

      if (task.type === 'file') {
        const collector = new FileCollector(task, this.checkpointManager);
        collector.on('log', (log, topic) => {
          this.batchSender.send(log, topic);
        });
        await collector.start();
        this.collectors.set(task.id, collector);
        console.log(`Started collector for task: ${task.name}`);
      }
    }

    this.isRunning = true;
    console.log('Log Agent started successfully');

    process.on('SIGTERM', () => this.stop());
    process.on('SIGINT', () => this.stop());
  }

  public async stop() {
    console.log('Stopping Log Agent...');
    this.heartbeatReporter.setStatus('paused');

    for (const collector of this.collectors.values()) {
      collector.stop();
    }
    this.collectors.clear();

    this.heartbeatReporter.stop();
    await this.batchSender.disconnect();
    this.checkpointManager.stop();

    this.isRunning = false;
    console.log('Log Agent stopped successfully');
    process.exit(0);
  }
}

const agent = new LogAgent();
agent.start().catch(error => {
  console.error('Failed to start Log Agent:', error);
  process.exit(1);
});
