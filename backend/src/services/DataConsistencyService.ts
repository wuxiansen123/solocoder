import { Pool } from 'pg';
import crypto from 'crypto';
import DataSource from '../models/DataSource';
import SyncTask from '../models/SyncTask';
import DataConsistencyReport from '../models/DataConsistencyReport';
import DataConsistencyDetail from '../models/DataConsistencyDetail';
import logger from '../utils/logger';

export interface ICheckOptions {
  batchSize?: number;
  compareAllColumns?: boolean;
  columnsToCompare?: string[];
  primaryKey?: string;
  limit?: number;
}

export interface ICheckResult {
  totalSourceRows: number;
  totalTargetRows: number;
  matchedRows: number;
  mismatchRows: number;
  missingInTarget: number;
  missingInSource: number;
  consistencyRate: number;
  details: Array<{
    primaryKey: string;
    type: 'mismatch' | 'missing_in_target' | 'missing_in_source';
    sourceData?: any;
    targetData?: any;
    diffColumns?: string[];
  }>;
}

export class DataConsistencyService {
  private sourcePool: Pool | null = null;
  private targetPool: Pool | null = null;

  async checkTaskConsistency(
    taskId: string,
    options: ICheckOptions = {}
  ): Promise<ICheckResult> {
    const task = await SyncTask.findByPk(taskId, {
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

    if (!sourceDs || !targetDs) {
      throw new Error('Source or target data source not found');
    }

    this.sourcePool = new Pool({
      host: sourceDs.connectionConfig.host,
      port: sourceDs.connectionConfig.port,
      user: sourceDs.connectionConfig.username,
      password: sourceDs.connectionConfig.password,
      database: sourceDs.connectionConfig.database,
    });

    this.targetPool = new Pool({
      host: targetDs.connectionConfig.host,
      port: targetDs.connectionConfig.port,
      user: targetDs.connectionConfig.username,
      password: targetDs.connectionConfig.password,
      database: targetDs.connectionConfig.database,
    });

    try {
      const result = await this.compareTables(
        task.sourceObjectName,
        task.targetObjectName,
        options
      );

      await this.saveReport(taskId, result);

      return result;
    } finally {
      await this.sourcePool.end();
      await this.targetPool.end();
      this.sourcePool = null;
      this.targetPool = null;
    }
  }

  private async compareTables(
    sourceTable: string,
    targetTable: string,
    options: ICheckOptions
  ): Promise<ICheckResult> {
    const {
      batchSize = 1000,
      compareAllColumns = true,
      primaryKey = 'id',
      limit = 10000,
    } = options;

    const sourceCountResult = await this.sourcePool!.query(
      `SELECT COUNT(*) as count FROM ${sourceTable}`
    );
    const targetCountResult = await this.targetPool!.query(
      `SELECT COUNT(*) as count FROM ${targetTable}`
    );

    const totalSourceRows = parseInt(sourceCountResult.rows[0].count, 10);
    const totalTargetRows = parseInt(targetCountResult.rows[0].count, 10);

    let matchedRows = 0;
    let mismatchRows = 0;
    let missingInTarget = 0;
    let missingInSource = 0;
    const details: ICheckResult['details'] = [];

    const columns = await this.getColumns(sourceTable, this.sourcePool!);
    const columnsToCompare = options.columnsToCompare || columns.filter(c => c !== primaryKey);

    let offset = 0;
    let processedRows = 0;

    while (processedRows < totalSourceRows && processedRows < limit) {
      const sourceRowsResult = await this.sourcePool!.query(
        `SELECT ${columns.join(', ')} FROM ${sourceTable} ORDER BY ${primaryKey} LIMIT $1 OFFSET $2`,
        [batchSize, offset]
      );

      const sourceRows = sourceRowsResult.rows;

      if (sourceRows.length === 0) {
        break;
      }

      const primaryKeyValues = sourceRows.map(row => row[primaryKey]);
      const placeholders = primaryKeyValues.map((_, i) => `$${i + 1}`).join(',');

      const targetRowsResult = await this.targetPool!.query(
        `SELECT ${columns.join(', ')} FROM ${targetTable} WHERE ${primaryKey} IN (${placeholders})`,
        primaryKeyValues
      );

      const targetRowsMap = new Map(
        targetRowsResult.rows.map(row => [row[primaryKey], row])
      );

      for (const sourceRow of sourceRows) {
        const pkValue = sourceRow[primaryKey];
        const targetRow = targetRowsMap.get(pkValue);

        if (!targetRow) {
          missingInTarget++;
          if (details.length < 1000) {
            details.push({
              primaryKey: String(pkValue),
              type: 'missing_in_target',
              sourceData: sourceRow,
            });
          }
        } else {
          const diffColumns = this.compareRows(sourceRow, targetRow, columnsToCompare);

          if (diffColumns.length === 0) {
            matchedRows++;
          } else {
            mismatchRows++;
            if (details.length < 1000) {
              details.push({
                primaryKey: String(pkValue),
                type: 'mismatch',
                sourceData: sourceRow,
                targetData: targetRow,
                diffColumns,
              });
            }
          }
        }
      }

      processedRows += sourceRows.length;
      offset += batchSize;
    }

    const consistencyRate = totalSourceRows > 0
      ? (matchedRows + (totalTargetRows - totalSourceRows)) / Math.max(totalSourceRows, totalTargetRows)
      : 1;

    return {
      totalSourceRows,
      totalTargetRows,
      matchedRows,
      mismatchRows,
      missingInTarget,
      missingInSource,
      consistencyRate,
      details,
    };
  }

  private compareRows(
    sourceRow: any,
    targetRow: any,
    columns: string[]
  ): string[] {
    const diffColumns: string[] = [];

    for (const column of columns) {
      const sourceValue = sourceRow[column];
      const targetValue = targetRow[column];

      if (!this.valuesEqual(sourceValue, targetValue)) {
        diffColumns.push(column);
      }
    }

    return diffColumns;
  }

  private valuesEqual(a: any, b: any): boolean {
    if (a === null && b === null) return true;
    if (a === null || b === null) return false;

    if (a instanceof Date && b instanceof Date) {
      return a.getTime() === b.getTime();
    }

    if (Buffer.isBuffer(a) && Buffer.isBuffer(b)) {
      return a.equals(b);
    }

    if (typeof a === 'object' && typeof b === 'object') {
      return JSON.stringify(a) === JSON.stringify(b);
    }

    return String(a) === String(b);
  }

  private async getColumns(table: string, pool: Pool): Promise<string[]> {
    const result = await pool.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
      [table]
    );
    return result.rows.map(row => row.column_name);
  }

  private async saveReport(taskId: string, result: ICheckResult): Promise<void> {
    const report = await DataConsistencyReport.create({
      taskId,
      totalSourceRows: result.totalSourceRows,
      totalTargetRows: result.totalTargetRows,
      matchedRows: result.matchedRows,
      mismatchRows: result.mismatchRows,
      missingInTarget: result.missingInTarget,
      missingInSource: result.missingInSource,
      consistencyRate: result.consistencyRate,
      checkTime: new Date(),
      status: 'completed',
    });

    if (result.details.length > 0) {
      const details = result.details.map(detail => ({
        reportId: report.id,
        primaryKey: detail.primaryKey,
        type: detail.type,
        sourceData: detail.sourceData,
        targetData: detail.targetData,
        diffColumns: detail.diffColumns,
      }));

      await DataConsistencyDetail.bulkCreate(details, {
        validate: true,
      });
    }

    logger.info(`Saved consistency report for task ${taskId}: rate=${result.consistencyRate}`);
  }

  async getLatestReport(taskId: string): Promise<any> {
    const report = await DataConsistencyReport.findOne({
      where: { taskId },
      order: [['checkTime', 'DESC']],
    });

    if (!report) {
      return null;
    }

    const details = await DataConsistencyDetail.findAll({
      where: { reportId: report.id },
      limit: 100,
    });

    return {
      ...report.toJSON(),
      details: details.map(d => d.toJSON()),
    };
  }

  async getReportHistory(
    taskId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<any> {
    const { count, rows } = await DataConsistencyReport.findAndCountAll({
      where: { taskId },
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [['checkTime', 'DESC']],
    });

    return {
      total: count,
      reports: rows,
      page,
      pageSize,
    };
  }
}

export default new DataConsistencyService();
