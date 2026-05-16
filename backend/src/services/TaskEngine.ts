import { EventEmitter } from 'events';
import mysql from 'mysql2/promise';
import SyncTask from '../models/SyncTask';
import TaskExecution from '../models/TaskExecution';
import DeadLetterQueue from '../models/DeadLetterQueue';
import DataSource from '../models/DataSource';
import MysqlBinlogService from './MysqlBinlogService';
import DataTransformer from './DataTransformer';
import TokenBucket from './TokenBucket';
import logger from '../utils/logger';
import { decryptPasswordsInConfig } from '../utils/encryption';

export type TaskEvent = 'started' | 'paused' | 'resumed' | 'stopped' | 'error' | 'progress' | 'completed';

export interface TaskProgress {
  taskId: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  currentLag: number;
  currentTps: number;
}

export class TaskEngine extends EventEmitter {
  private task: SyncTask;
  private sourceDataSource?: DataSource;
  private targetDataSource?: DataSource;
  private binlogService?: MysqlBinlogService;
  private transformer?: DataTransformer;
  private tokenBucket?: TokenBucket;
  private isRunning: boolean = false;
  private isPaused: boolean = false;
  private progress: TaskProgress;
  private startTime: number = 0;
  private lastProcessedTime: number = 0;
  private sourceConnection?: any;
  private targetConnection?: any;

  constructor(task: SyncTask) {
    super();
    this.task = task;
    this.progress = {
      taskId: task.id,
      totalRows: 0,
      successRows: 0,
      failedRows: 0,
      currentLag: 0,
      currentTps: 0,
    };
  }

  async start(): Promise<void> {
    logger.info(`Starting task engine for task ${this.task.id}`);

    try {
      this.sourceDataSource = await DataSource.findByPk(this.task.sourceDataSourceId);
      this.targetDataSource = await DataSource.findByPk(this.task.targetDataSourceId);

      if (!this.sourceDataSource || !this.targetDataSource) {
        throw new Error('Source or target data source not found');
      }

      this.transformer = new DataTransformer(
        this.task.transformRules || [],
        this.task.fieldMapping || []
      );

      const maxTps = this.task.scheduleConfig?.maxTps || 5000;
      this.tokenBucket = new TokenBucket(maxTps);
      this.tokenBucket.start();

      this.isRunning = true;
      this.isPaused = false;
      this.startTime = Date.now();

      await this.connectSources();

      switch (this.task.syncType) {
        case 'full':
          await this.runFullSync();
          break;
        case 'incremental':
          await this.runIncrementalSync();
          break;
        case 'realtime_cdc':
          await this.runRealtimeCDC();
          break;
        default:
          throw new Error(`Unknown sync type: ${this.task.syncType}`);
      }

      this.emit('started', this.progress);
    } catch (error: any) {
      logger.error(`Failed to start task ${this.task.id}:`, error);
      await this.handleError(error);
      throw error;
    }
  }

  async pause(): Promise<void> {
    logger.info(`Pausing task ${this.task.id}`);
    this.isPaused = true;
    await this.updateTaskStatus('paused');
    this.emit('paused');
  }

  async resume(): Promise<void> {
    logger.info(`Resuming task ${this.task.id}`);
    this.isPaused = false;
    await this.updateTaskStatus('running');
    this.emit('resumed');
  }

  async stop(): Promise<void> {
    logger.info(`Stopping task ${this.task.id}`);
    this.isRunning = false;
    this.isPaused = false;

    if (this.binlogService) {
      await this.binlogService.stop();
    }

    if (this.tokenBucket) {
      this.tokenBucket.stop();
    }

    await this.disconnectSources();
    await this.updateTaskStatus('stopped');
    await this.updateExecutionStatus('completed');

    this.emit('stopped', this.progress);
  }

  private async connectSources(): Promise<void> {
    if (this.sourceDataSource?.type === 'mysql') {
      const config = decryptPasswordsInConfig(this.sourceDataSource.connectionConfig);
      this.sourceConnection = await mysql.createConnection({
        host: config.host,
        port: config.port || 3306,
        user: config.username,
        password: config.password,
        database: config.database,
      });
    }

    if (this.targetDataSource?.type === 'mysql') {
      const config = decryptPasswordsInConfig(this.targetDataSource.connectionConfig);
      this.targetConnection = await mysql.createConnection({
        host: config.host,
        port: config.port || 3306,
        user: config.username,
        password: config.password,
        database: config.database,
      });
    }
  }

  private async disconnectSources(): Promise<void> {
    if (this.sourceConnection) {
      await this.sourceConnection.end().catch(() => {});
    }
    if (this.targetConnection) {
      await this.targetConnection.end().catch(() => {});
    }
  }

  private async runFullSync(): Promise<void> {
    logger.info(`Starting full sync for task ${this.task.id}`);
    
    const batchSize = this.task.scheduleConfig?.batchSize || 1000;
    let lastId = 0;
    let hasMore = true;

    while (hasMore && this.isRunning) {
      await this.waitIfPaused();
      await this.tokenBucket!.waitForTokens(batchSize);

      const [rows] = await this.sourceConnection.execute(
        `SELECT * FROM ${this.task.sourceObjectName} WHERE id > ? ORDER BY id ASC LIMIT ?`,
        [lastId, batchSize]
      ) as any;

      if (rows.length === 0) {
        hasMore = false;
        break;
      }

      lastId = rows[rows.length - 1].id;
      await this.processBatch(rows);
    }

    await this.markCompleted();
  }

  private async runIncrementalSync(): Promise<void> {
    logger.info(`Starting incremental sync for task ${this.task.id}`);
    
    const batchSize = this.task.scheduleConfig?.batchSize || 1000;
    let lastSyncTime = new Date(0);

    while (this.isRunning) {
      await this.waitIfPaused();
      await this.tokenBucket!.waitForTokens(batchSize);

      const [rows] = await this.sourceConnection.execute(
        `SELECT * FROM ${this.task.sourceObjectName} WHERE updated_at > ? ORDER BY updated_at ASC LIMIT ?`,
        [lastSyncTime, batchSize]
      ) as any;

      if (rows.length > 0) {
        lastSyncTime = rows[rows.length - 1].updated_at;
        await this.processBatch(rows);
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  private async runRealtimeCDC(): Promise<void> {
    logger.info(`Starting realtime CDC for task ${this.task.id}`);
    
    if (!this.sourceDataSource) return;

    const config = decryptPasswordsInConfig(this.sourceDataSource.connectionConfig);
    this.binlogService = new MysqlBinlogService(this.task.id, config);

    this.binlogService.on('event', async (event) => {
      await this.waitIfPaused();
      await this.tokenBucket!.waitForTokens(1);
      await this.processCDCEvent(event);
    });

    this.binlogService.on('error', async (error) => {
      await this.handleError(error);
    });

    await this.binlogService.start();
  }

  private async processBatch(rows: any[]): Promise<void> {
    const transformedResults = this.transformer!.transformBatch(rows);
    const validRows = transformedResults.filter(r => !r.filtered && r.errors.length === 0);

    for (const result of validRows) {
      await this.writeToTarget(result.data);
      this.progress.successRows++;
    }

    const failedCount = transformedResults.filter(r => r.errors.length > 0).length;
    this.progress.failedRows += failedCount;
    this.progress.totalRows += rows.length;

    this.lastProcessedTime = Date.now();
    this.updateProgressMetrics();
    this.emit('progress', this.progress);
  }

  private async processCDCEvent(event: any): Promise<void> {
    const data = event.after || event.before;
    if (!data) return;

    const transformed = this.transformer!.transform(data);
    
    if (transformed.filtered) {
      return;
    }

    if (transformed.errors.length > 0) {
      await this.addToDeadLetterQueue(data, transformed.errors.join(', '));
      this.progress.failedRows++;
      return;
    }

    try {
      await this.writeToTargetWithRetry(transformed.data, event.eventType);
      this.progress.successRows++;
    } catch (error: any) {
      await this.addToDeadLetterQueue(data, error.message);
      this.progress.failedRows++;
    }

    this.progress.totalRows++;
    this.progress.currentLag = Date.now() - event.timestamp * 1000;
    this.lastProcessedTime = Date.now();
    
    this.updateProgressMetrics();
    this.emit('progress', this.progress);

    await this.binlogService!.savePosition(event.binlogFilename, event.binlogPosition);
  }

  private async writeToTarget(data: Record<string, any>): Promise<void> {
    const columns = Object.keys(data).join(', ');
    const placeholders = Object.keys(data).map(() => '?').join(', ');
    const values = Object.values(data);

    await this.targetConnection.execute(
      `INSERT INTO ${this.task.targetObjectName} (${columns}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ?`,
      [...values, data]
    );
  }

  private async writeToTargetWithRetry(data: Record<string, any>, operation: string, retries: number = 3): Promise<void> {
    const delays = [1000, 5000, 15000];

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        if (operation === 'DELETE') {
          const keys = Object.keys(data).map(k => `${k} = ?`).join(' AND ');
          await this.targetConnection.execute(
            `DELETE FROM ${this.task.targetObjectName} WHERE ${keys}`,
            Object.values(data)
          );
        } else {
          await this.writeToTarget(data);
        }
        return;
      } catch (error) {
        if (attempt === retries) throw error;
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
      }
    }
  }

  private async addToDeadLetterQueue(data: Record<string, any>, reason: string): Promise<void> {
    await DeadLetterQueue.create({
      taskId: this.task.id,
      data,
      failureReason: reason,
      status: 'pending',
    });
  }

  private async waitIfPaused(): Promise<void> {
    while (this.isPaused && this.isRunning) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  private async handleError(error: Error): Promise<void> {
    logger.error(`Task ${this.task.id} error:`, error);
    await this.updateTaskStatus('error');
    await this.updateExecutionStatus('failed', error.message);
    this.emit('error', error);
  }

  private async markCompleted(): Promise<void> {
    logger.info(`Task ${this.task.id} completed`);
    await this.updateTaskStatus('stopped');
    await this.updateExecutionStatus('completed');
    await this.stop();
    this.emit('completed', this.progress);
  }

  private async updateTaskStatus(status: string): Promise<void> {
    await this.task.update({ status });
  }

  private async updateExecutionStatus(status: string, errorMessage?: string): Promise<void> {
    const execution = await TaskExecution.findOne({
      where: { taskId: this.task.id, status: 'running' },
      order: [['createdAt', 'DESC']],
    });

    if (execution) {
      await execution.update({
        status,
        endTime: new Date(),
        totalRows: this.progress.totalRows,
        successRows: this.progress.successRows,
        failedRows: this.progress.failedRows,
        errorMessage,
      });
    }
  }

  private updateProgressMetrics(): void {
    const elapsed = (this.lastProcessedTime - this.startTime) / 1000;
    if (elapsed > 0) {
      this.progress.currentTps = Math.round(this.progress.successRows / elapsed);
    }
  }

  getProgress(): TaskProgress {
    return { ...this.progress };
  }

  getStatus(): 'running' | 'paused' | 'stopped' | 'error' {
    if (!this.isRunning) return 'stopped';
    if (this.isPaused) return 'paused';
    return 'running';
  }
}

export default TaskEngine;
