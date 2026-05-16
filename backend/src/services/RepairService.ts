import { Pool, PoolClient } from 'pg';
import DataRepair, { RepairType, RepairStatus } from '../models/DataRepair';
import ConsistencyCheck from '../models/ConsistencyCheck';
import CheckDifference from '../models/CheckDifference';
import SyncTask from '../models/SyncTask';
import DataSource from '../models/DataSource';
import RepairError, { ErrorType } from '../models/RepairError';
import logger from '../utils/logger';

export class RepairService {
  private taskMap: Map<string, Promise<any>> = new Map();

  async startRepair(checkId: string, repairType: RepairType): Promise<DataRepair> {
    const check = await ConsistencyCheck.findByPk(checkId);
    if (!check) {
      throw new Error('Consistency check not found');
    }

    const repair = await DataRepair.create({
      checkId,
      repairType,
      status: 'pending',
    });

    const repairPromise = this.executeRepair(repair.id);
    this.taskMap.set(repair.id, repairPromise);

    repairPromise.catch((err) => {
      logger.error('Repair task failed:', err);
    }).finally(() => {
      this.taskMap.delete(repair.id);
    });

    return repair;
  }

  private async executeRepair(repairId: string): Promise<void> {
    const repair = await DataRepair.findByPk(repairId);
    if (!repair) {
      throw new Error('Repair not found');
    }

    await repair.update({ status: 'running', startTime: new Date() });

    try {
      const check = await ConsistencyCheck.findByPk(repair.checkId);
      if (!check) {
        throw new Error('Consistency check not found');
      }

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
        const table = check.checkScope.table;
        const backupTable = `repair_backup_${Date.now()}_${table}`;

        await this.backupTargetData(targetPool, table, backupTable);
        await repair.update({ backupTableName: backupTable });

        const differences = await CheckDifference.findAll({
          where: { checkId: repair.checkId, repaired: false },
        });

        let successCount = 0;
        let failCount = 0;
        const batchSize = 100;

        for (let i = 0; i < differences.length; i += batchSize) {
          const batch = differences.slice(i, i + batchSize);
          const results = await this.processRepairBatch(
            sourcePool,
            targetPool,
            table,
            batch,
            repair.repairType,
            repair.id
          );

          successCount += results.success;
          failCount += results.failed;

          await repair.update({
            affectedRows: successCount + failCount,
            successRows: successCount,
            failedRows: failCount,
          });
        }

        await repair.update({ status: 'completed', endTime: new Date() });
        logger.info(`Repair completed: success=${successCount}, failed=${failCount}`);
      } finally {
        await sourcePool.end();
        await targetPool.end();
      }
    } catch (error) {
      await repair.update({
        status: 'failed',
        endTime: new Date(),
      });
      throw error;
    }
  }

  private async backupTargetData(pool: Pool, table: string, backupTable: string): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`CREATE TABLE ${backupTable} AS SELECT * FROM ${table} WHERE 1=0`);
      await client.query(`INSERT INTO ${backupTable} SELECT * FROM ${table}`);
      await client.query('COMMIT');
      logger.info(`Backup created: ${backupTable}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private classifyError(error: any): ErrorType {
    const errorMessage = error?.message || '';
    const errorCode = error?.code || '';

    if (errorCode === '23505' || errorCode === '23503' || errorCode === '23502') {
      return 'constraint_violation';
    }
    if (errorCode === '22000' || errorCode === '22001' || errorCode === '22003') {
      return 'data_integrity';
    }
    if (errorCode === '08000' || errorCode === '08003' || errorCode === '08006') {
      return 'connection_error';
    }
    if (errorMessage.includes('unique constraint') || errorMessage.includes('foreign key')) {
      return 'constraint_violation';
    }
    if (errorMessage.includes('connection') || errorMessage.includes('timeout')) {
      return 'connection_error';
    }
    return 'unknown';
  }

  private async logRepairError(
    repairId: string,
    primaryKeyValue: string,
    error: any,
    errorDetails?: Record<string, any>
  ): Promise<void> {
    try {
      const errorType = this.classifyError(error);
      const errorMessage = error?.message || String(error);

      await RepairError.create({
        repairId,
        primaryKeyValue,
        errorType,
        errorMessage,
        errorDetails: {
          code: error?.code,
          stack: error?.stack,
          ...errorDetails,
        },
      });
    } catch (logError) {
      logger.error('Failed to log repair error:', logError);
    }
  }

  private async processRepairBatch(
    sourcePool: Pool,
    targetPool: Pool,
    table: string,
    differences: CheckDifference[],
    repairType: RepairType,
    repairId: string
  ): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;
    const transactionBatchSize = 100;

    const columnsResult = await targetPool.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
      [table]
    );
    const columns = columnsResult.rows.map(r => r.column_name);
    const primaryKey = 'id';

    for (let i = 0; i < differences.length; i += transactionBatchSize) {
      const transactionBatch = differences.slice(i, i + transactionBatchSize);
      const client = await targetPool.connect();

      try {
        await client.query('BEGIN');

        for (const diff of transactionBatch) {
          try {
            if (repairType === 'auto') {
              switch (diff.diffType) {
                case 'source_only':
                  await this.insertRow(sourcePool, client, table, columns, diff.primaryKeyValue, primaryKey);
                  break;
                case 'target_only':
                  await this.deleteRow(client, table, diff.primaryKeyValue, primaryKey);
                  break;
                case 'data_mismatch':
                  await this.updateRow(sourcePool, client, table, columns, diff.primaryKeyValue, primaryKey);
                  break;
              }
            } else if (repairType === 'insert' && diff.diffType === 'source_only') {
              await this.insertRow(sourcePool, client, table, columns, diff.primaryKeyValue, primaryKey);
            } else if (repairType === 'delete' && diff.diffType === 'target_only') {
              await this.deleteRow(client, table, diff.primaryKeyValue, primaryKey);
            } else if (repairType === 'update' && diff.diffType === 'data_mismatch') {
              await this.updateRow(sourcePool, client, table, columns, diff.primaryKeyValue, primaryKey);
            }

            await diff.update({ repaired: true });
            success++;
          } catch (error) {
            logger.error(`Failed to repair row ${diff.primaryKeyValue}:`, error);
            await this.logRepairError(repairId, diff.primaryKeyValue, error, {
              diffType: diff.diffType,
            });
            failed++;
          }
        }

        await client.query('COMMIT');
      } catch (transactionError) {
        logger.error('Transaction error, rolling back:', transactionError);
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          logger.error('Error during rollback:', rollbackError);
        }
      } finally {
        client.release();
      }
    }

    return { success, failed };
  }

  private async insertRow(
    sourcePool: Pool,
    targetClient: PoolClient,
    table: string,
    columns: string[],
    idValue: string,
    primaryKey: string
  ): Promise<void> {
    const sourceResult = await sourcePool.query(
      `SELECT * FROM ${table} WHERE ${primaryKey} = $1`,
      [idValue]
    );

    if (sourceResult.rows.length === 0) {
      throw new Error('Source row not found');
    }

    const row = sourceResult.rows[0];
    const columnList = columns.join(', ');
    const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
    const values = columns.map(col => row[col]);

    await targetClient.query(
      `INSERT INTO ${table} (${columnList}) VALUES (${placeholders})`,
      values
    );
  }

  private async deleteRow(
    targetClient: PoolClient,
    table: string,
    idValue: string,
    primaryKey: string
  ): Promise<void> {
    await targetClient.query(
      `DELETE FROM ${table} WHERE ${primaryKey} = $1`,
      [idValue]
    );
  }

  private async updateRow(
    sourcePool: Pool,
    targetClient: PoolClient,
    table: string,
    columns: string[],
    idValue: string,
    primaryKey: string
  ): Promise<void> {
    const sourceResult = await sourcePool.query(
      `SELECT * FROM ${table} WHERE ${primaryKey} = $1`,
      [idValue]
    );

    if (sourceResult.rows.length === 0) {
      throw new Error('Source row not found');
    }

    const row = sourceResult.rows[0];
    const updateColumns = columns.filter(c => c !== primaryKey);
    const setClause = updateColumns.map((col, i) => `${col} = $${i + 2}`).join(', ');
    const values = [idValue, ...updateColumns.map(col => row[col])];

    await targetClient.query(
      `UPDATE ${table} SET ${setClause} WHERE ${primaryKey} = $1`,
      values
    );
  }

  private createPool(config: any): Pool {
    return new Pool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: 5,
      idleTimeoutMillis: 30000,
    });
  }

  async getRepairResult(repairId: string): Promise<any> {
    const repair = await DataRepair.findByPk(repairId, {
      include: [{ model: ConsistencyCheck, as: 'check' }],
    });

    if (!repair) {
      throw new Error('Repair not found');
    }

    return repair;
  }

  async getRepairList(checkId?: string, page: number = 1, pageSize: number = 20): Promise<any> {
    const where: any = {};
    if (checkId) {
      where.checkId = checkId;
    }

    return await DataRepair.findAndCountAll({
      where,
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [['createdAt', 'DESC']],
      include: [{ model: ConsistencyCheck, as: 'check', attributes: ['id', 'taskId'] }],
    });
  }

  async getRepairErrors(
    repairId: string,
    page: number = 1,
    pageSize: number = 50,
    resolved?: boolean
  ): Promise<any> {
    const where: any = { repairId };
    if (resolved !== undefined) {
      where.resolved = resolved;
    }

    return await RepairError.findAndCountAll({
      where,
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [['createdAt', 'DESC']],
    });
  }

  async retryError(errorId: string): Promise<void> {
    const error = await RepairError.findByPk(errorId, {
      include: [{ model: DataRepair, as: 'repair' }],
    });

    if (!error) {
      throw new Error('Repair error not found');
    }

    const repair = error.get('repair') as DataRepair;
    const check = await ConsistencyCheck.findByPk(repair.checkId);
    if (!check) {
      throw new Error('Consistency check not found');
    }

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
      const table = check.checkScope.table;
      const columnsResult = await targetPool.query(
        `SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
        [table]
      );
      const columns = columnsResult.rows.map(r => r.column_name);
      const primaryKey = 'id';

      const difference = await CheckDifference.findOne({
        where: { checkId: repair.checkId, primaryKeyValue: error.primaryKeyValue },
      });

      if (!difference) {
        throw new Error('Difference not found');
      }

      const client = await targetPool.connect();
      try {
        await client.query('BEGIN');

        if (difference.diffType === 'source_only') {
          await this.insertRow(sourcePool, client, table, columns, error.primaryKeyValue, primaryKey);
        } else if (difference.diffType === 'target_only') {
          await this.deleteRow(client, table, error.primaryKeyValue, primaryKey);
        } else if (difference.diffType === 'data_mismatch') {
          await this.updateRow(sourcePool, client, table, columns, error.primaryKeyValue, primaryKey);
        }

        await difference.update({ repaired: true });
        await error.update({ resolved: true, retryCount: error.retryCount + 1 });
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } finally {
      await sourcePool.end();
      await targetPool.end();
    }
  }

  async bulkRetryErrors(repairId: string): Promise<{ success: number; failed: number }> {
    const errors = await RepairError.findAll({
      where: { repairId, resolved: false },
    });

    let success = 0;
    let failed = 0;

    for (const error of errors) {
      try {
        await this.retryError(error.id);
        success++;
      } catch (err) {
        await error.update({ retryCount: error.retryCount + 1 });
        failed++;
      }
    }

    return { success, failed };
  }
}

export default new RepairService();
