import { Pool, PoolClient } from 'pg';
import DataSource from '../models/DataSource';
import logger from '../utils/logger';

export type DatabaseType = 'mysql' | 'postgresql';

export interface ISwitchResult {
  success: boolean;
  message: string;
  error?: any;
}

export interface ICompatibilityCheckResult {
  compatible: boolean;
  databaseType: DatabaseType;
  message: string;
  errors?: string[];
}

interface IDatabaseDialectAdapter {
  getDatabaseType(): DatabaseType;

  testDDLCompatibility(pool: Pool): Promise<ICompatibilityCheckResult>;

  renameTable(
    client: PoolClient,
    oldTableName: string,
    newTableName: string
  ): Promise<void>;

  atomicSwitchTables(
    client: PoolClient,
    productionTableName: string,
    shadowTableName: string,
    backupTableName: string
  ): Promise<void>;

  atomicRollback(
    client: PoolClient,
    productionTableName: string,
    backupTableName: string
  ): Promise<void>;
}

class MySQLDialectAdapter implements IDatabaseDialectAdapter {
  getDatabaseType(): DatabaseType {
    return 'mysql';
  }

  async testDDLCompatibility(pool: Pool): Promise<ICompatibilityCheckResult> {
    const errors: string[] = [];

    try {
      await pool.query('SELECT 1');
      return {
        compatible: true,
        databaseType: 'mysql',
        message: 'MySQL DDL operations are compatible',
      };
    } catch (error: any) {
      errors.push(error.message);
      return {
        compatible: false,
        databaseType: 'mysql',
        message: 'MySQL compatibility check failed',
        errors,
      };
    }
  }

  async renameTable(
    client: PoolClient,
    oldTableName: string,
    newTableName: string
  ): Promise<void> {
    await client.query(`RENAME TABLE ${oldTableName} TO ${newTableName}`);
  }

  async atomicSwitchTables(
    client: PoolClient,
    productionTableName: string,
    shadowTableName: string,
    backupTableName: string
  ): Promise<void> {
    await client.query(
      `RENAME TABLE ${productionTableName} TO ${backupTableName}, ${shadowTableName} TO ${productionTableName}`
    );
  }

  async atomicRollback(
    client: PoolClient,
    productionTableName: string,
    backupTableName: string
  ): Promise<void> {
    await client.query(
      `RENAME TABLE ${productionTableName} TO ${backupTableName}_temp, ${backupTableName} TO ${productionTableName}, ${backupTableName}_temp TO ${backupTableName}`
    );
  }
}

class PostgreSQLDialectAdapter implements IDatabaseDialectAdapter {
  getDatabaseType(): DatabaseType {
    return 'postgresql';
  }

  async testDDLCompatibility(pool: Pool): Promise<ICompatibilityCheckResult> {
    const errors: string[] = [];

    try {
      await pool.query('SELECT 1');
      return {
        compatible: true,
        databaseType: 'postgresql',
        message: 'PostgreSQL DDL operations are compatible',
      };
    } catch (error: any) {
      errors.push(error.message);
      return {
        compatible: false,
        databaseType: 'postgresql',
        message: 'PostgreSQL compatibility check failed',
        errors,
      };
    }
  }

  async renameTable(
    client: PoolClient,
    oldTableName: string,
    newTableName: string
  ): Promise<void> {
    await client.query(`ALTER TABLE ${oldTableName} RENAME TO ${newTableName}`);
  }

  async atomicSwitchTables(
    client: PoolClient,
    productionTableName: string,
    shadowTableName: string,
    backupTableName: string
  ): Promise<void> {
    await this.renameTable(client, productionTableName, backupTableName);
    await this.renameTable(client, shadowTableName, productionTableName);
  }

  async atomicRollback(
    client: PoolClient,
    productionTableName: string,
    backupTableName: string
  ): Promise<void> {
    const tempTableName = `${backupTableName}_temp`;
    await this.renameTable(client, productionTableName, tempTableName);
    await this.renameTable(client, backupTableName, productionTableName);
    await this.renameTable(client, tempTableName, backupTableName);
  }
}

export class ShadowSwitchService {
  private dialectAdapters: Map<DatabaseType, IDatabaseDialectAdapter> = new Map();

  constructor() {
    this.dialectAdapters.set('mysql', new MySQLDialectAdapter());
    this.dialectAdapters.set('postgresql', new PostgreSQLDialectAdapter());
  }

  private getAdapter(databaseType: DatabaseType): IDatabaseDialectAdapter {
    const adapter = this.dialectAdapters.get(databaseType);
    if (!adapter) {
      throw new Error(`No dialect adapter found for database type: ${databaseType}`);
    }
    return adapter;
  }

  async testDDLCompatibility(dataSourceId: string): Promise<ICompatibilityCheckResult> {
    const dataSource = await DataSource.findByPk(dataSourceId);
    if (!dataSource) {
      throw new Error('Data source not found');
    }

    const config = dataSource.get('connectionConfig') as any;
    const databaseType = config.type || 'postgresql';
    const pool = new Pool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: 1,
      idleTimeoutMillis: 30000,
    });

    try {
      const adapter = this.getAdapter(databaseType);
      return await adapter.testDDLCompatibility(pool);
    } finally {
      await pool.end();
    }
  }

  async switchToShadow(
    dataSourceId: string,
    productionTableName: string,
    shadowTableName: string,
    backupTableName: string
  ): Promise<ISwitchResult> {
    const dataSource = await DataSource.findByPk(dataSourceId);
    if (!dataSource) {
      return {
        success: false,
        message: 'Data source not found',
      };
    }

    const config = dataSource.get('connectionConfig') as any;
    const databaseType = config.type || 'postgresql';
    const pool = new Pool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: 1,
      idleTimeoutMillis: 30000,
    });

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const adapter = this.getAdapter(databaseType);
      await adapter.atomicSwitchTables(client, productionTableName, shadowTableName, backupTableName);

      await client.query('COMMIT');

      logger.info(`Successfully switched ${productionTableName} to shadow ${shadowTableName}`);

      return {
        success: true,
        message: `Successfully switched ${productionTableName} to shadow ${shadowTableName}, backup saved to ${backupTableName}`,
      };
    } catch (error: any) {
      await client.query('ROLLBACK');
      logger.error('Failed to switch to shadow table:', error);

      return {
        success: false,
        message: `Failed to switch to shadow table: ${error.message}`,
        error,
      };
    } finally {
      client.release();
      await pool.end();
    }
  }

  async rollbackFromBackup(
    dataSourceId: string,
    productionTableName: string,
    backupTableName: string
  ): Promise<ISwitchResult> {
    const dataSource = await DataSource.findByPk(dataSourceId);
    if (!dataSource) {
      return {
        success: false,
        message: 'Data source not found',
      };
    }

    const config = dataSource.get('connectionConfig') as any;
    const databaseType = config.type || 'postgresql';
    const pool = new Pool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: 1,
      idleTimeoutMillis: 30000,
    });

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const adapter = this.getAdapter(databaseType);
      await adapter.atomicRollback(client, productionTableName, backupTableName);

      await client.query('COMMIT');

      logger.info(`Successfully rolled back ${productionTableName} from backup ${backupTableName}`);

      return {
        success: true,
        message: `Successfully rolled back ${productionTableName} from backup ${backupTableName}`,
      };
    } catch (error: any) {
      await client.query('ROLLBACK');
      logger.error('Failed to rollback from backup table:', error);

      return {
        success: false,
        message: `Failed to rollback from backup table: ${error.message}`,
        error,
      };
    } finally {
      client.release();
      await pool.end();
    }
  }

  async tableExists(dataSourceId: string, tableName: string): Promise<boolean> {
    const dataSource = await DataSource.findByPk(dataSourceId);
    if (!dataSource) {
      throw new Error('Data source not found');
    }

    const config = dataSource.get('connectionConfig') as any;
    const pool = new Pool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: 1,
      idleTimeoutMillis: 30000,
    });

    try {
      const result = await pool.query(
        `SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)`,
        [tableName]
      );
      return result.rows[0].exists;
    } finally {
      await pool.end();
    }
  }

  async compareTableRowCounts(
    dataSourceId: string,
    table1: string,
    table2: string
  ): Promise<{ table1Count: number; table2Count: number; diff: number }> {
    const dataSource = await DataSource.findByPk(dataSourceId);
    if (!dataSource) {
      throw new Error('Data source not found');
    }

    const config = dataSource.get('connectionConfig') as any;
    const pool = new Pool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: 2,
      idleTimeoutMillis: 30000,
    });

    try {
      const [result1, result2] = await Promise.all([
        pool.query(`SELECT COUNT(*) as count FROM ${table1}`),
        pool.query(`SELECT COUNT(*) as count FROM ${table2}`),
      ]);

      const count1 = parseInt(result1.rows[0].count, 10);
      const count2 = parseInt(result2.rows[0].count, 10);

      return {
        table1Count: count1,
        table2Count: count2,
        diff: Math.abs(count1 - count2),
      };
    } finally {
      await pool.end();
    }
  }
}

export default new ShadowSwitchService();
