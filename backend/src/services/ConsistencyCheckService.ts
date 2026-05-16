import { Pool, PoolClient, QueryResult } from 'pg';
import { createHash } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import ConsistencyCheck, { CheckType, CheckStatus } from '../models/ConsistencyCheck';
import CheckDifference from '../models/CheckDifference';
import SyncTask from '../models/SyncTask';
import DataSource from '../models/DataSource';
import logger from '../utils/logger';

interface IShardConfig {
  startId: number;
  endId: number;
}

class Semaphore {
  private permits: number;
  private maxPermits: number;
  private waitingQueue: Array<() => void> = [];
  private waitTimeout: number;

  constructor(permits: number, waitTimeout: number = 30 * 60 * 1000) {
    this.permits = permits;
    this.maxPermits = permits;
    this.waitTimeout = waitTimeout;
  }

  acquire(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        const index = this.waitingQueue.indexOf(resolve);
        if (index !== -1) {
          this.waitingQueue.splice(index, 1);
          reject(new Error('Wait timeout: system is too busy'));
        }
      }, this.waitTimeout);

      if (this.permits > 0) {
        this.permits--;
        clearTimeout(timeoutId);
        resolve();
      } else {
        this.waitingQueue.push(() => {
          clearTimeout(timeoutId);
          resolve();
        });
      }
    });
  }

  release(): void {
    this.permits++;
    if (this.waitingQueue.length > 0) {
      this.permits--;
      const resolve = this.waitingQueue.shift();
      if (resolve) {
        resolve();
      }
    }
  }

  getCurrentDepth(): number {
    return this.waitingQueue.length;
  }

  getAvailablePermits(): number {
    return this.permits;
  }

  getMaxPermits(): number {
    return this.maxPermits;
  }
}

const MAX_CONCURRENT_SHARDS = parseInt(process.env.CONSISTENCY_MAX_CONCURRENT_SHARDS || '4', 10);
const globalShardSemaphore = new Semaphore(MAX_CONCURRENT_SHARDS);

export function getShardConcurrencyStats() {
  return {
    maxConcurrentShards: globalShardSemaphore.getMaxPermits(),
    availablePermits: globalShardSemaphore.getAvailablePermits(),
    waitingQueueDepth: globalShardSemaphore.getCurrentDepth(),
  };
}

interface IRowHash {
  id: string | number;
  hash: string;
  rawData: Record<string, any>;
}

const NULL_PLACEHOLDER = '\0N';

export function standardizedConcat(values: any[]): string {
  const normalizedValues = values.map(value => {
    if (value === null || value === undefined) {
      return NULL_PLACEHOLDER;
    }
    return String(value);
  });
  return normalizedValues.join('|');
}

export function computeMD5Hash(str: string): string {
  return createHash('md5').update(str, 'utf8').digest('hex');
}

export function normalizeValueForComparison(value: any): any {
  if (value === null || value === undefined) {
    return NULL_PLACEHOLDER;
  }
  return value;
}

export class ConsistencyCheckService {
  private taskMap: Map<string, Promise<any>> = new Map();

  async startCheck(taskId: string, checkType: CheckType, checkScope?: {
    table?: string;
    splitField?: string;
    splitCount?: number;
    condition?: string;
  }): Promise<ConsistencyCheck> {
    const task = await SyncTask.findByPk(taskId);
    if (!task) {
      throw new Error('Sync task not found');
    }

    const check = await ConsistencyCheck.create({
      taskId,
      checkType,
      checkScope: {
        table: checkScope?.table || task.sourceObjectName,
        splitField: checkScope?.splitField || 'id',
        splitCount: checkScope?.splitCount || 4,
        condition: checkScope?.condition,
      },
      status: 'pending',
    });

    const checkPromise = this.executeCheck(check.id);
    this.taskMap.set(check.id, checkPromise);

    checkPromise.catch((err) => {
      logger.error('Consistency check failed:', err);
    }).finally(() => {
      this.taskMap.delete(check.id);
    });

    return check;
  }

  private async executeCheck(checkId: string): Promise<void> {
    const check = await ConsistencyCheck.findByPk(checkId);
    if (!check) {
      throw new Error('Check not found');
    }

    await check.update({ status: 'running', startTime: new Date() });

    try {
      const task = await SyncTask.findByPk(check.taskId, {
        include: [
          { model: DataSource, as: 'sourceDataSource' },
          { model: DataSource, as: 'targetDataSource' },
        ],
      });

      if (!task) {
        throw new Error('Sync task not found');
      }

      const sourceDs = task.get('sourceDataSource') as DataSource;
      const targetDs = task.get('targetDataSource') as DataSource;

      const sourcePool = this.createPool(sourceDs.connectionConfig);
      const targetPool = this.createPool(targetDs.connectionConfig);

      try {
        if (check.checkType === 'row_count') {
          await this.performRowCountCheck(check, sourcePool, targetPool);
        } else {
          await this.performFullDataCheck(check, sourcePool, targetPool);
        }

        await check.update({ status: 'completed', endTime: new Date() });
      } finally {
        await sourcePool.end();
        await targetPool.end();
      }
    } catch (error) {
      await check.update({
        status: 'failed',
        endTime: new Date(),
      });
      throw error;
    }
  }

  private async performRowCountCheck(
    check: ConsistencyCheck,
    sourcePool: Pool,
    targetPool: Pool
  ): Promise<void> {
    const { table } = check.checkScope;

    const sourceResult = await sourcePool.query(`SELECT COUNT(*) as count FROM ${table}`);
    const targetResult = await targetPool.query(`SELECT COUNT(*) as count FROM ${table}`);

    const sourceRows = parseInt(sourceResult.rows[0].count, 10);
    const targetRows = parseInt(targetResult.rows[0].count, 10);
    const diffRows = Math.abs(sourceRows - targetRows);

    await check.update({ sourceRows, targetRows, diffRows });

    if (diffRows > 0) {
      logger.warn(`Row count mismatch detected: source=${sourceRows}, target=${targetRows}`);
    }
  }

  private async performFullDataCheck(
    check: ConsistencyCheck,
    sourcePool: Pool,
    targetPool: Pool
  ): Promise<void> {
    const { table, splitField, splitCount, condition } = check.checkScope;

    const maxIdResult = await sourcePool.query(
      `SELECT MAX(${splitField}) as max_id FROM ${table} ${condition ? `WHERE ${condition}` : ''}`
    );
    const maxId = parseInt(maxIdResult.rows[0].max_id || '0', 10);

    if (maxId === 0) {
      logger.warn('Source table is empty');
      return;
    }

    const shardSize = Math.ceil(maxId / splitCount);
    const shards: IShardConfig[] = [];

    for (let i = 0; i < splitCount; i++) {
      shards.push({
        startId: i * shardSize + 1,
        endId: Math.min((i + 1) * shardSize, maxId),
      });
    }

    let sourceOnlyCount = 0;
    let targetOnlyCount = 0;
    let mismatchCount = 0;

    logger.info(`Starting full data check with ${shards.length} shards. Current concurrency: ${getShardConcurrencyStats().availablePermits}/${MAX_CONCURRENT_SHARDS}`);

    for (const shard of shards) {
      try {
        await globalShardSemaphore.acquire();
      } catch (error) {
        logger.error('Shard waiting timeout:', error);
        throw error;
      }

      try {
        const sourceHashPromise = this.getHashByRange(sourcePool, table, splitField, shard.startId, shard.endId, condition);
        const targetHashPromise = this.getHashByRange(targetPool, table, splitField, shard.startId, shard.endId, condition);

        const [sourceHashes, targetHashes] = await Promise.all([sourceHashPromise, targetHashPromise]);

        const sourceMap = new Map(sourceHashes.map(h => [String(h.id), { hash: h.hash, data: h.rawData }]));
        const targetMap = new Map(targetHashes.map(h => [String(h.id), { hash: h.hash, data: h.rawData }]));

        const allIds = new Set([...sourceMap.keys(), ...targetMap.keys()]);

        for (const id of allIds) {
          const sourceInfo = sourceMap.get(id);
          const targetInfo = targetMap.get(id);

          if (sourceInfo && !targetInfo) {
            sourceOnlyCount++;
            await CheckDifference.create({
              checkId: check.id,
              diffType: 'source_only',
              primaryKeyValue: id,
              sourceData: sourceInfo.data,
            });
          } else if (!sourceInfo && targetInfo) {
            targetOnlyCount++;
            await CheckDifference.create({
              checkId: check.id,
              diffType: 'target_only',
              primaryKeyValue: id,
              targetData: targetInfo.data,
            });
          } else if (sourceInfo && targetInfo && sourceInfo.hash !== targetInfo.hash) {
            mismatchCount++;
            
            const diffFields = this.findDifferentFields(sourceInfo.data, targetInfo.data);
            const hasNullMismatch = this.checkForNullFieldMismatch(sourceInfo.data, targetInfo.data);

            await CheckDifference.create({
              checkId: check.id,
              diffType: 'data_mismatch',
              primaryKeyValue: id,
              sourceData: sourceInfo.data,
              targetData: targetInfo.data,
              diffFields,
              nullFieldMismatch: hasNullMismatch,
            });
          }
        }
      } finally {
        globalShardSemaphore.release();
      }
    }

    const diffRows = sourceOnlyCount + targetOnlyCount + mismatchCount;

    await check.update({
      sourceOnlyRows: sourceOnlyCount,
      targetOnlyRows: targetOnlyCount,
      dataMismatchRows: mismatchCount,
      diffRows,
    });

    logger.info(`Full data check completed: source_only=${sourceOnlyCount}, target_only=${targetOnlyCount}, mismatch=${mismatchCount}`);
  }

  private findDifferentFields(
    sourceData: Record<string, any>,
    targetData: Record<string, any>
  ): Array<{ field: string; sourceValue: any; targetValue: any }> {
    const diffFields: Array<{ field: string; sourceValue: any; targetValue: any }> = [];
    const allFields = new Set([...Object.keys(sourceData), ...Object.keys(targetData)]);

    for (const field of allFields) {
      const sourceVal = sourceData[field];
      const targetVal = targetData[field];
      
      const normalizedSource = normalizeValueForComparison(sourceVal);
      const normalizedTarget = normalizeValueForComparison(targetVal);

      if (normalizedSource !== normalizedTarget) {
        diffFields.push({
          field,
          sourceValue: sourceVal,
          targetValue: targetVal,
        });
      }
    }

    return diffFields;
  }

  private checkForNullFieldMismatch(
    sourceData: Record<string, any>,
    targetData: Record<string, any>
  ): boolean {
    const allFields = new Set([...Object.keys(sourceData), ...Object.keys(targetData)]);

    for (const field of allFields) {
      const sourceVal = sourceData[field];
      const targetVal = targetData[field];

      const sourceIsNull = sourceVal === null || sourceVal === undefined;
      const targetIsNull = targetVal === null || targetVal === undefined;

      if (sourceIsNull !== targetIsNull) {
        return true;
      }
    }

    return false;
  }

  private async getHashByRange(
    pool: Pool,
    table: string,
    splitField: string,
    startId: number,
    endId: number,
    condition?: string
  ): Promise<IRowHash[]> {
    const columnsResult = await pool.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
      [table]
    );
    const columns = columnsResult.rows.map(r => r.column_name);
    const dataColumns = columns.filter(c => c !== splitField);

    let whereClause = `WHERE ${splitField} BETWEEN $1 AND $2`;
    if (condition) {
      whereClause += ` AND (${condition})`;
    }

    const selectColumns = columns.join(', ');
    const query = `
      SELECT ${selectColumns}
      FROM ${table}
      ${whereClause}
      ORDER BY ${splitField}
    `;

    const result = await pool.query(query, [startId, endId]);

    return result.rows.map((row: any) => {
      const id = row[splitField];
      const valuesToHash = dataColumns.map(col => row[col]);
      const concatStr = standardizedConcat(valuesToHash);
      const hash = computeMD5Hash(concatStr);

      const rawData: Record<string, any> = {};
      dataColumns.forEach(col => {
        rawData[col] = row[col];
      });

      return { id, hash, rawData };
    });
  }

  private createPool(config: any): Pool {
    return new Pool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }

  async getCheckReport(checkId: string): Promise<any> {
    const check = await ConsistencyCheck.findByPk(checkId, {
      include: [{ model: SyncTask, as: 'syncTask' }],
    });

    if (!check) {
      throw new Error('Check not found');
    }

    const differences = await CheckDifference.findAndCountAll({
      where: { checkId },
      limit: 100,
    });

    return {
      check,
      totalDifferences: differences.count,
      sampleDifferences: differences.rows,
    };
  }

  async getDifferences(
    checkId: string,
    diffType?: string,
    page: number = 1,
    pageSize: number = 50
  ): Promise<{ count: number; rows: CheckDifference[] }> {
    const where: any = { checkId };
    if (diffType) {
      where.diffType = diffType;
    }

    return await CheckDifference.findAndCountAll({
      where,
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [['createdAt', 'DESC']],
    });
  }

  async getCheckList(taskId?: string, page: number = 1, pageSize: number = 20): Promise<any> {
    const where: any = {};
    if (taskId) {
      where.taskId = taskId;
    }

    return await ConsistencyCheck.findAndCountAll({
      where,
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [['createdAt', 'DESC']],
      include: [{ model: SyncTask, as: 'syncTask', attributes: ['id', 'name'] }],
    });
  }
}

export default new ConsistencyCheckService();
