import { v4 as uuidv4 } from 'uuid';
import { sequelize, ConfigItem, ConfigRelease, ConfigReleaseItem, ReleaseTransaction, ConfigBaselineSnapshot } from '../models';
import logger from '../utils/logger';
import { zlib } from 'zlib';

const BASELINE_MERGE_INTERVAL = 10;
const COMPRESSION_THRESHOLD_DAYS = 30;

interface ReleaseStep {
  name: string;
  execute: () => Promise<void>;
  compensate: () => Promise<void>;
}

export class ReleaseTransactionManager {
  private pendingTransactions: Map<string, ReleaseStep[]>;

  constructor() {
    this.pendingTransactions = new Map();
    this.startRecovery();
  }

  async prepareRelease(
    appId: string,
    envId: string,
    configChanges: Array<{
      key: string;
      oldValue?: string;
      newValue?: string;
      operation: 'add' | 'update' | 'delete';
      valueType?: string;
      isSensitive?: boolean;
    }>,
    publisherId: string,
    releaseType: 'full' | 'gray' | 'rollback' = 'full',
    grayPercent: number = 100
  ): Promise<{ transactionId: string; releaseId: string; version: string }> {
    const transactionId = uuidv4();
    const version = `v1.0.0-${Date.now()}`;

    logger.info(`[ReleaseTransactionManager] Preparing release ${transactionId} for app ${appId}`);

    const t = await sequelize.transaction();

    try {
      const release = await ConfigRelease.create(
        {
          app_id: appId,
          env_id: envId,
          version,
          release_type: releaseType,
          config_snapshot: {},
          change_diff: configChanges.map(c => ({
            key: c.key,
            oldValue: c.oldValue,
            newValue: c.newValue,
          })),
          publisher_id: publisherId,
          publish_status: 'releasing',
          gray_percent: grayPercent,
        },
        { transaction: t }
      );

      await ConfigReleaseItem.bulkCreate(
        configChanges.map(c => ({
          release_id: release.id,
          config_key: c.key,
          old_value: c.oldValue,
          new_value: c.newValue,
          operation_type: c.operation,
          value_type: c.valueType,
          is_sensitive: c.isSensitive || false,
        })),
        { transaction: t }
      );

      const transaction = await ReleaseTransaction.create(
        {
          id: transactionId,
          release_id: release.id,
          app_id: appId,
          env_id: envId,
          transaction_status: 'preparing',
          phase: 'prepare',
          current_step: 0,
          total_steps: 4,
          step_details: [],
          prepare_log: {
            configChangesCount: configChanges.length,
            version,
          },
        },
        { transaction: t }
      );

      await t.commit();
      await transaction.update({ transaction_status: 'prepared' });

      logger.info(`[ReleaseTransactionManager] Release ${transactionId} prepared successfully`);
      return { transactionId, releaseId: release.id, version };
    } catch (error) {
      await t.rollback();
      logger.error(`[ReleaseTransactionManager] Prepare failed for ${transactionId}:`, error);
      throw error;
    }
  }

  async commitRelease(
    transactionId: string,
    channelPool?: any
  ): Promise<{ success: boolean; version: string; changedKeys: string[] }> {
    const transaction = await ReleaseTransaction.findByPk(transactionId);
    if (!transaction) {
      throw new Error(`Transaction ${transactionId} not found`);
    }

    if (transaction.transaction_status !== 'prepared') {
      throw new Error(`Transaction ${transactionId} is not in prepared state`);
    }

    await transaction.update({
      transaction_status: 'committing',
      phase: 'commit',
      current_step: 1,
    });

    try {
      const release = await ConfigRelease.findByPk(transaction.release_id!);
      if (!release) {
        throw new Error('Release not found');
      }

      const releaseItems = await ConfigReleaseItem.findAll({
        where: { release_id: release.id },
      });

      const stepDetails: any[] = [];

      stepDetails.push({
        step: 1,
        name: 'update_config_items',
        status: 'running',
        startTime: new Date().toISOString(),
      });
      await transaction.update({ step_details: stepDetails });

      await this.updateConfigItems(releaseItems, transaction.app_id, transaction.env_id);
      stepDetails[0].status = 'completed';
      stepDetails[0].endTime = new Date().toISOString();

      stepDetails.push({
        step: 2,
        name: 'build_snapshot',
        status: 'running',
        startTime: new Date().toISOString(),
      });
      await transaction.update({ step_details: stepDetails });

      const fullSnapshot = await this.buildFullSnapshot(transaction.app_id, transaction.env_id);
      await release.update({ config_snapshot: fullSnapshot });
      stepDetails[1].status = 'completed';
      stepDetails[1].endTime = new Date().toISOString();

      stepDetails.push({
        step: 3,
        name: 'create_baseline',
        status: 'running',
        startTime: new Date().toISOString(),
      });
      await transaction.update({ step_details: stepDetails });

      await this.checkAndCreateBaseline(transaction.app_id, transaction.env_id, release.version);
      stepDetails[2].status = 'completed';
      stepDetails[2].endTime = new Date().toISOString();

      stepDetails.push({
        step: 4,
        name: 'publish_notification',
        status: 'running',
        startTime: new Date().toISOString(),
      });
      await transaction.update({ step_details: stepDetails });

      const changedKeys = releaseItems.map(item => item.config_key);
      const changedValues: Record<string, any> = {};
      for (const item of releaseItems) {
        if (item.new_value !== undefined) {
          changedValues[item.config_key] = item.is_sensitive ? '******' : item.new_value;
        }
      }

      if (channelPool) {
        await channelPool.publishChange(transaction.app_id, transaction.env_id, release.version, changedKeys, changedValues);
      }

      stepDetails[3].status = 'completed';
      stepDetails[3].endTime = new Date().toISOString();

      await release.update({ publish_status: 'released', completed_at: new Date() });
      await transaction.update({
        transaction_status: 'committed',
        current_step: 4,
        step_details: stepDetails,
        completed_at: new Date(),
      });

      logger.info(`[ReleaseTransactionManager] Release ${transactionId} committed successfully`);
      return { success: true, version: release.version, changedKeys };
    } catch (error) {
      logger.error(`[ReleaseTransactionManager] Commit failed for ${transactionId}:`, error);
      await this.compensateRelease(transactionId);
      throw error;
    }
  }

  private async updateConfigItems(
    releaseItems: any[],
    appId: string,
    envId: string
  ): Promise<void> {
    for (const item of releaseItems) {
      if (item.operation_type === 'delete') {
        await ConfigItem.destroy({
          where: { app_id: appId, env_id: envId, key: item.config_key },
        });
      } else {
        const [configItem, created] = await ConfigItem.findOrCreate({
          where: { app_id: appId, env_id: envId, key: item.config_key },
          defaults: {
            value: item.new_value,
            value_type: item.value_type,
            is_sensitive: item.is_sensitive,
            version: 1,
          },
        });

        if (!created) {
          await configItem.update({
            value: item.new_value,
            value_type: item.value_type,
            is_sensitive: item.is_sensitive,
            version: configItem.version + 1,
          });
        }
      }
    }
  }

  private async buildFullSnapshot(appId: string, envId: string): Promise<Record<string, any>> {
    const configItems = await ConfigItem.findAll({
      where: { app_id: appId, env_id: envId },
      attributes: ['key', 'value', 'value_type', 'is_sensitive'],
    });

    const snapshot: Record<string, any> = {};
    for (const item of configItems) {
      if (item.is_sensitive) {
        snapshot[item.key] = '******';
      } else {
        snapshot[item.key] = item.value;
      }
    }

    return snapshot;
  }

  private async checkAndCreateBaseline(
    appId: string,
    envId: string,
    currentVersion: string
  ): Promise<void> {
    const releaseCount = await ConfigRelease.count({
      where: { app_id: appId, env_id: envId, publish_status: 'released' },
    });

    if (releaseCount % BASELINE_MERGE_INTERVAL !== 0) {
      return;
    }

    const allReleases = await ConfigRelease.findAll({
      where: { app_id: appId, env_id: envId, publish_status: 'released' },
      order: [['created_at', 'ASC']],
    });

    if (allReleases.length < BASELINE_MERGE_INTERVAL) return;

    const startRelease = allReleases[allReleases.length - BASELINE_MERGE_INTERVAL];
    const endRelease = allReleases[allReleases.length - 1];

    const fullSnapshot = await this.buildFullSnapshot(appId, envId);
    const snapshotJson = JSON.stringify(fullSnapshot);

    const baseline = await ConfigBaselineSnapshot.create({
      app_id: appId,
      env_id: envId,
      baseline_version: currentVersion,
      from_version: startRelease.version,
      to_version: endRelease.version,
      config_snapshot: fullSnapshot,
      snapshot_size: snapshotJson.length,
      is_compressed: false,
    });

    logger.info(`[ReleaseTransactionManager] Created baseline ${baseline.baseline_version} for ${appId}/${envId}`);
  }

  async compensateRelease(transactionId: string): Promise<void> {
    const transaction = await ReleaseTransaction.findByPk(transactionId);
    if (!transaction) {
      logger.warn(`[ReleaseTransactionManager] Transaction ${transactionId} not found for compensation`);
      return;
    }

    await transaction.update({
      transaction_status: 'rolling_back',
      phase: 'compensate',
    });

    try {
      logger.info(`[ReleaseTransactionManager] Compensating release ${transactionId}`);

      const releaseItems = await ConfigReleaseItem.findAll({
        where: { release_id: transaction.release_id },
      });

      for (const item of releaseItems) {
        if (item.operation_type === 'add') {
          await ConfigItem.destroy({
            where: { app_id: transaction.app_id, env_id: transaction.env_id, key: item.config_key },
          });
        } else if (item.operation_type === 'delete' || item.operation_type === 'update') {
          if (item.old_value !== undefined) {
            const [configItem] = await ConfigItem.findOrCreate({
              where: { app_id: transaction.app_id, env_id: transaction.env_id, key: item.config_key },
              defaults: { value: item.old_value, version: 1 },
            });
            if (!configItem.isNewRecord) {
              await configItem.update({ value: item.old_value });
            }
          }
        }
      }

      const release = await ConfigRelease.findByPk(transaction.release_id);
      if (release) {
        await release.update({ publish_status: 'rolled_back' });
      }

      await transaction.update({
        transaction_status: 'rolled_back',
        completed_at: new Date(),
      });

      logger.info(`[ReleaseTransactionManager] Release ${transactionId} rolled back successfully`);
    } catch (error) {
      logger.error(`[ReleaseTransactionManager] Compensation failed for ${transactionId}:`, error);
      await transaction.update({
        transaction_status: 'failed',
        error_message: String(error),
      });
    }
  }

  private async startRecovery(): Promise<void> {
    try {
      const incompleteTransactions = await ReleaseTransaction.findAll({
        where: {
          transaction_status: ['preparing', 'prepared', 'committing', 'rolling_back'],
        },
      });

      if (incompleteTransactions.length > 0) {
        logger.info(`[ReleaseTransactionManager] Found ${incompleteTransactions.length} incomplete transactions for recovery`);

        for (const tx of incompleteTransactions) {
          if (tx.transaction_status === 'prepared' || tx.transaction_status === 'committing') {
            logger.info(`[ReleaseTransactionManager] Recovering transaction ${tx.id} - attempting commit`);
            try {
              await this.commitRelease(tx.id);
            } catch (error) {
              await this.compensateRelease(tx.id);
            }
          } else {
            logger.info(`[ReleaseTransactionManager] Rolling back transaction ${tx.id}`);
            await this.compensateRelease(tx.id);
          }
        }
      }
    } catch (error) {
      logger.error('[ReleaseTransactionManager] Recovery failed:', error);
    }
  }

  async getConfigAtVersion(
    appId: string,
    envId: string,
    targetVersion: string
  ): Promise<Record<string, any>> {
    const baselines = await ConfigBaselineSnapshot.findAll({
      where: { app_id: appId, env_id: envId },
      order: [['created_at', 'DESC']],
    });

    let baseline: any = null;
    for (const b of baselines) {
      if (b.baseline_version <= targetVersion) {
        baseline = b;
        break;
      }
    }

    let config: Record<string, any> = baseline ? { ...baseline.config_snapshot } : {};

    const releases = await ConfigRelease.findAll({
      where: {
        app_id: appId,
        env_id: envId,
        publish_status: 'released',
        version: { [baseline ? '>' : '<=']: baseline ? baseline.baseline_version : targetVersion },
      },
      order: [['created_at', 'ASC']],
    });

    for (const release of releases) {
      if (release.version > targetVersion) break;

      const releaseItems = await ConfigReleaseItem.findAll({
        where: { release_id: release.id },
      });

      for (const item of releaseItems) {
        if (item.operation_type === 'delete') {
          delete config[item.config_key];
        } else {
          config[item.config_key] = item.new_value;
        }
      }
    }

    return config;
  }

  async getVersionDiff(
    appId: string,
    envId: string,
    version1: string,
    version2: string
  ): Promise<Array<{ key: string; oldValue?: string; newValue?: string; type: string }>> {
    const config1 = await this.getConfigAtVersion(appId, envId, version1);
    const config2 = await this.getConfigAtVersion(appId, envId, version2);

    const allKeys = new Set([...Object.keys(config1), ...Object.keys(config2)]);
    const diffs: any[] = [];

    for (const key of allKeys) {
      const val1 = config1[key];
      const val2 = config2[key];

      if (val1 === undefined) {
        diffs.push({ key, newValue: val2, type: 'add' });
      } else if (val2 === undefined) {
        diffs.push({ key, oldValue: val1, type: 'delete' });
      } else if (JSON.stringify(val1) !== JSON.stringify(val2)) {
        diffs.push({ key, oldValue: val1, newValue: val2, type: 'update' });
      }
    }

    return diffs;
  }

  async compressOldSnapshots(): Promise<void> {
    const cutoffDate = new Date(Date.now() - COMPRESSION_THRESHOLD_DAYS * 24 * 60 * 60 * 1000);

    const uncompressedSnapshots = await ConfigBaselineSnapshot.findAll({
      where: { is_compressed: false, created_at: { '<': cutoffDate } },
    });

    logger.info(`[ReleaseTransactionManager] Found ${uncompressedSnapshots.length} snapshots to compress`);

    for (const snapshot of uncompressedSnapshots) {
      try {
        const jsonStr = JSON.stringify(snapshot.config_snapshot);
        const compressed = zlib.gzipSync(jsonStr);

        await snapshot.update({
          config_snapshot: {},
          compressed_data: compressed,
          is_compressed: true,
          snapshot_size: compressed.length,
        });

        logger.debug(`[ReleaseTransactionManager] Compressed snapshot ${snapshot.id}`);
      } catch (error) {
        logger.error(`[ReleaseTransactionManager] Failed to compress snapshot ${snapshot.id}:`, error);
      }
    }
  }
}

export default ReleaseTransactionManager;