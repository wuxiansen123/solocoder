import DataLineage, { ChangeType } from '../models/DataLineage';
import DataDeadLetterLineage from '../models/DataDeadLetterLineage';
import SyncTask from '../models/SyncTask';
import DataSource from '../models/DataSource';
import { Op } from 'sequelize';
import { EventEmitter } from 'events';
import logger from '../utils/logger';

export interface ILineageRecord {
  targetTableName: string;
  targetPrimaryKey: string;
  sourceDataSourceId: string;
  sourceTableName: string;
  sourcePrimaryKey: string;
  syncTaskId: string;
  executionBatchId?: string;
  changeType?: ChangeType;
}

export interface ILineageNode {
  id: string;
  type: 'data_source' | 'table' | 'record';
  name: string;
  meta?: any;
}

export interface ILineageEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  taskId?: string;
}

export interface ILineageGraph {
  nodes: ILineageNode[];
  edges: ILineageEdge[];
}

export interface ILineageBufferStats {
  currentDepth: number;
  maxDepth: number;
  totalProcessed: number;
  totalDropped: number;
  totalErrors: number;
}

class LineageBuffer extends EventEmitter {
  private buffer: ILineageRecord[] = [];
  private readonly maxBufferSize: number;
  private readonly batchSize: number;
  private readonly flushIntervalMs: number;
  private flushTimer: NodeJS.Timeout | null = null;
  private isFlushing = false;
  private totalProcessed = 0;
  private totalDropped = 0;
  private totalErrors = 0;
  private retryCount = 3;

  constructor(config: {
    maxBufferSize?: number;
    batchSize?: number;
    flushIntervalMs?: number;
    retryCount?: number;
  } = {}) {
    super();
    this.maxBufferSize = config.maxBufferSize || 5000;
    this.batchSize = config.batchSize || 500;
    this.flushIntervalMs = config.flushIntervalMs || 1000;
    this.retryCount = config.retryCount || 3;
  }

  start(): void {
    if (this.flushTimer) return;
    this.flushTimer = setInterval(() => this.flush(), this.flushIntervalMs);
    logger.info('LineageBuffer started with config:', {
      maxBufferSize: this.maxBufferSize,
      batchSize: this.batchSize,
      flushIntervalMs: this.flushIntervalMs,
    });
  }

  stop(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush();
    logger.info('LineageBuffer stopped');
  }

  add(record: ILineageRecord | ILineageRecord[]): void {
    const records = Array.isArray(record) ? record : [record];
    
    for (const r of records) {
      if (this.buffer.length >= this.maxBufferSize) {
        this.totalDropped++;
        logger.warn(`LineageBuffer full, dropping record. Current depth: ${this.buffer.length}`);
        this.emit('bufferFull', { depth: this.buffer.length });
      } else {
        this.buffer.push(r);
      }
    }
  }

  getCurrentDepth(): number {
    return this.buffer.length;
  }

  getStats(): ILineageBufferStats {
    return {
      currentDepth: this.buffer.length,
      maxDepth: this.maxBufferSize,
      totalProcessed: this.totalProcessed,
      totalDropped: this.totalDropped,
      totalErrors: this.totalErrors,
    };
  }

  private async flush(): Promise<void> {
    if (this.isFlushing || this.buffer.length === 0) {
      return;
    }

    this.isFlushing = true;
    const batch = this.buffer.splice(0, this.batchSize);

    try {
      await this.flushBatchWithRetry(batch);
      this.totalProcessed += batch.length;
      this.emit('batchFlushed', { count: batch.length, totalProcessed: this.totalProcessed });
    } catch (error) {
      this.totalErrors += batch.length;
      logger.error(`Failed to flush lineage batch after ${this.retryCount} retries, sending to dead letter queue`, error);
      
      try {
        await DataDeadLetterLineage.bulkCreate(
          batch.map(r => ({
            targetTableName: r.targetTableName,
            targetPrimaryKey: r.targetPrimaryKey,
            sourceDataSourceId: r.sourceDataSourceId,
            sourceTableName: r.sourceTableName,
            sourcePrimaryKey: r.sourcePrimaryKey,
            syncTaskId: r.syncTaskId,
            executionBatchId: r.executionBatchId,
            changeType: r.changeType,
            errorMessage: error instanceof Error ? error.message : String(error),
          }))
        );
        this.emit('deadLetter', { count: batch.length });
      } catch (dlqError) {
        logger.error('Failed to write to dead letter queue:', dlqError);
      }
    } finally {
      this.isFlushing = false;
    }
  }

  private async flushBatchWithRetry(batch: ILineageRecord[]): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.retryCount; attempt++) {
      try {
        await DataLineage.bulkCreate(batch, {
          validate: true,
          ignoreDuplicates: false,
        });
        logger.debug(`Flushed lineage batch of ${batch.length} records on attempt ${attempt}`);
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        logger.warn(`Flush attempt ${attempt}/${this.retryCount} failed:`, lastError.message);
        
        if (attempt < this.retryCount) {
          await new Promise(resolve => setTimeout(resolve, 100 * attempt));
        }
      }
    }

    throw lastError;
  }
}

export class LineageService {
  private lineageBuffer: LineageBuffer;
  private static instance: LineageService | null = null;

  constructor(config?: {
    maxBufferSize?: number;
    batchSize?: number;
    flushIntervalMs?: number;
    retryCount?: number;
  }) {
    this.lineageBuffer = new LineageBuffer(config);
    if (!LineageService.instance) {
      LineageService.instance = this;
      this.lineageBuffer.start();
    }
  }

  static getInstance(): LineageService {
    if (!LineageService.instance) {
      LineageService.instance = new LineageService();
    }
    return LineageService.instance;
  }

  static shutdown(): void {
    if (LineageService.instance) {
      LineageService.instance.lineageBuffer.stop();
      LineageService.instance = null;
    }
  }

  getBufferStats(): ILineageBufferStats {
    return this.lineageBuffer.getStats();
  }

  async recordLineage(records: ILineageRecord | ILineageRecord[]): Promise<void> {
    const recordArray = Array.isArray(records) ? records : [records];
    this.lineageBuffer.add(recordArray);
  }

  async queryLineageByTarget(targetTable: string, targetKey: string): Promise<any[]> {
    const lineageRecords = await DataLineage.findAll({
      where: {
        targetTableName: targetTable,
        targetPrimaryKey: targetKey,
      },
      include: [
        { model: DataSource, as: 'sourceDataSource' },
        { model: SyncTask, as: 'syncTask' },
      ],
      order: [['processedAt', 'DESC']],
      limit: 100,
    });

    return lineageRecords;
  }

  async queryLineageBySource(sourceTable: string, sourceKey: string): Promise<any[]> {
    const lineageRecords = await DataLineage.findAll({
      where: {
        sourceTableName: sourceTable,
        sourcePrimaryKey: sourceKey,
      },
      include: [
        { model: DataSource, as: 'sourceDataSource' },
        { model: SyncTask, as: 'syncTask' },
      ],
      order: [['processedAt', 'DESC']],
      limit: 100,
    });

    return lineageRecords;
  }

  async getLineageGraph(targetTable: string, targetKey?: string): Promise<ILineageGraph> {
    const nodes: Map<string, ILineageNode> = new Map();
    const edges: Map<string, ILineageEdge> = new Map();

    let whereClause: any = { targetTableName: targetTable };
    if (targetKey) {
      whereClause.targetPrimaryKey = targetKey;
    }

    const lineageRecords = await DataLineage.findAll({
      where: whereClause,
      include: [
        { model: DataSource, as: 'sourceDataSource' },
        { model: SyncTask, as: 'syncTask' },
      ],
      limit: 500,
    });

    for (const record of lineageRecords) {
      const sourceDs = record.get('sourceDataSource') as DataSource;
      const syncTask = record.get('syncTask') as SyncTask;

      const sourceDsId = `ds_${sourceDs.id}`;
      if (!nodes.has(sourceDsId)) {
        nodes.set(sourceDsId, {
          id: sourceDsId,
          type: 'data_source',
          name: sourceDs.name,
          meta: { type: sourceDs.type },
        });
      }

      const sourceTableId = `table_${sourceDs.id}_${record.sourceTableName}`;
      if (!nodes.has(sourceTableId)) {
        nodes.set(sourceTableId, {
          id: sourceTableId,
          type: 'table',
          name: record.sourceTableName,
          meta: { dataSourceId: sourceDs.id },
        });
      }

      const targetTableId = `table_target_${record.targetTableName}`;
      if (!nodes.has(targetTableId)) {
        nodes.set(targetTableId, {
          id: targetTableId,
          type: 'table',
          name: record.targetTableName,
          meta: { isTarget: true },
        });
      }

      const dsToSourceEdgeId = `${sourceDsId}_to_${sourceTableId}`;
      if (!edges.has(dsToSourceEdgeId)) {
        edges.set(dsToSourceEdgeId, {
          id: dsToSourceEdgeId,
          source: sourceDsId,
          target: sourceTableId,
          label: 'contains',
        });
      }

      const syncEdgeId = `${sourceTableId}_to_${targetTableId}_${syncTask.id}`;
      if (!edges.has(syncEdgeId)) {
        edges.set(syncEdgeId, {
          id: syncEdgeId,
          source: sourceTableId,
          target: targetTableId,
          label: syncTask.name,
          taskId: syncTask.id,
        });
      }

      if (targetKey) {
        const recordId = `record_${targetTable}_${targetKey}`;
        if (!nodes.has(recordId)) {
          nodes.set(recordId, {
            id: recordId,
            type: 'record',
            name: `${targetTable}#${targetKey}`,
            meta: { primaryKey: targetKey },
          });
        }

        const recordEdgeId = `${targetTableId}_to_${recordId}`;
        if (!edges.has(recordEdgeId)) {
          edges.set(recordEdgeId, {
            id: recordEdgeId,
            source: targetTableId,
            target: recordId,
            label: 'contains_record',
          });
        }
      }
    }

    return {
      nodes: Array.from(nodes.values()),
      edges: Array.from(edges.values()),
    };
  }

  async getLineageHistory(taskId: string, page: number = 1, pageSize: number = 50): Promise<any> {
    return await DataLineage.findAndCountAll({
      where: { syncTaskId: taskId },
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [['processedAt', 'DESC']],
      include: [
        { model: DataSource, as: 'sourceDataSource', attributes: ['id', 'name'] },
        { model: SyncTask, as: 'syncTask', attributes: ['id', 'name'] },
      ],
    });
  }

  async cleanupOldRecords(retentionDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const deletedCount = await DataLineage.destroy({
      where: {
        processedAt: {
          [Op.lt]: cutoffDate,
        },
      },
    });

    logger.info(`Cleaned up ${deletedCount} old lineage records`);
    return deletedCount;
  }

  async getLineageStats(days: number = 7): Promise<any> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await DataLineage.findAll({
      where: {
        processedAt: {
          [Op.gte]: startDate,
        },
      },
      attributes: [
        'syncTaskId',
        'changeType',
        [DataLineage.sequelize!.fn('COUNT', DataLineage.sequelize!.literal('*')), 'count'],
        [DataLineage.sequelize!.fn('DATE', DataLineage.sequelize!.col('processed_at')), 'date'],
      ],
      group: ['syncTaskId', 'changeType', 'date'],
      raw: true,
    });

    return records;
  }
}

export default new LineageService();
