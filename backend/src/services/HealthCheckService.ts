import cron from 'node-cron';
import DataSource from '../models/DataSource';
import { DataSourceTester } from './DataSourceTester';
import logger from '../utils/logger';
import { config } from '../config';

export class HealthCheckService {
  private static instance: HealthCheckService;
  private task: any;

  private constructor() {}

  static getInstance(): HealthCheckService {
    if (!HealthCheckService.instance) {
      HealthCheckService.instance = new HealthCheckService();
    }
    return HealthCheckService.instance;
  }

  start() {
    const intervalMs = config.intervals.healthCheck;
    const cronExpr = `*/${Math.floor(intervalMs / 1000)} * * * *`;
    
    this.task = cron.schedule(cronExpr, async () => {
      logger.info('Starting data source health check');
      await this.checkAllDataSources();
    });

    logger.info('Health check service started');
  }

  stop() {
    if (this.task) {
      this.task.stop();
      logger.info('Health check service stopped');
    }
  }

  async checkAllDataSources(): Promise<void> {
    try {
      const dataSources = await DataSource.findAll();
      
      for (const dataSource of dataSources) {
        await this.checkDataSource(dataSource);
      }
      
      logger.info(`Health check completed for ${dataSources.length} data sources`);
    } catch (error) {
      logger.error('Health check failed:', error);
    }
  }

  async checkDataSource(dataSource: DataSource): Promise<void> {
    try {
      const decryptedConfig = dataSource.getDecryptedConfig();
      const result = await DataSourceTester.test(dataSource.type, decryptedConfig);
      
      await dataSource.update({
        status: result.success ? 'connected' : 'error',
        lastCheckTime: new Date(),
      });
      
      if (!result.success) {
        logger.warn(`Data source ${dataSource.name} (${dataSource.id}) health check failed: ${result.message}`);
      }
    } catch (error: any) {
      logger.error(`Error checking data source ${dataSource.name}:`, error);
      await dataSource.update({
        status: 'error',
        lastCheckTime: new Date(),
      });
    }
  }
}

export default HealthCheckService.getInstance();
