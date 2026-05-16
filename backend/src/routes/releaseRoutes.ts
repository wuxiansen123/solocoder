import { Router, Request, Response } from 'express';
import { authenticate, checkAppPermission } from '../middleware/auth';
import { sequelize, App, Environment, ConfigItem, ConfigRelease, ConfigReleaseItem } from '../models';
import { performanceMonitor } from '../services/PerformanceMonitor';
import logger from '../utils/logger';

const router = Router();

router.post('/apps/:appId/envs/:envId/releases', authenticate, checkAppPermission('write'), async (req: any, res: Response) => {
  const startTime = Date.now();
  const transaction = await sequelize.transaction();

  try {
    const { appId, envId } = req.params;
    const { configChanges, releaseType = 'full', grayPercent = 100 } = req.body;

    const app = await App.findByPk(appId);
    if (!app) {
      await transaction.rollback();
      return res.status(404).json({ code: 404, message: 'App not found', data: null });
    }

    const environment = await Environment.findByPk(envId);
    if (!environment) {
      await transaction.rollback();
      return res.status(404).json({ code: 404, message: 'Environment not found', data: null });
    }

    const releaseTransactionManager = req.releaseTransactionManager;

    if (!releaseTransactionManager) {
      return legacyRelease(appId, envId, configChanges, releaseType, grayPercent, req.user.id, res);
    }

    const prepared = await releaseTransactionManager.prepareRelease(
      appId,
      envId,
      configChanges,
      req.user.id,
      releaseType,
      grayPercent
    );

    const result = await releaseTransactionManager.commitRelease(prepared.transactionId, req.longPollChannelPool);

    await transaction.commit();
    performanceMonitor.recordLatency('release.prepare_and_commit', Date.now() - startTime);

    res.json({
      code: 0,
      message: 'Release completed successfully',
      data: {
        releaseId: prepared.releaseId,
        version: prepared.version,
        changedKeys: result.changedKeys,
      },
    });
  } catch (error: any) {
    await transaction.rollback();
    logger.error('Create release error:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

async function legacyRelease(
  appId: string,
  envId: string,
  configChanges: any[],
  releaseType: string,
  grayPercent: number,
  publisherId: string,
  res: Response
) {
  const transaction = await sequelize.transaction();

  try {
    const version = `v1.0.0-${Date.now()}`;

    const snapshot: Record<string, any> = {};
    for (const change of configChanges) {
      snapshot[change.key] = change.newValue;
    }

    const release = await ConfigRelease.create(
      {
        app_id: appId,
        env_id: envId,
        version,
        release_type: releaseType,
        config_snapshot: snapshot,
        change_diff: configChanges,
        publisher_id: publisherId,
        publish_status: 'releasing',
        gray_percent: grayPercent,
      },
      { transaction }
    );

    await ConfigReleaseItem.bulkCreate(
      configChanges.map((c: any) => ({
        release_id: release.id,
        config_key: c.key,
        old_value: c.oldValue,
        new_value: c.newValue,
        operation_type: c.operation,
      })),
      { transaction }
    );

    for (const change of configChanges) {
      if (change.operation === 'delete') {
        await ConfigItem.destroy({
          where: { app_id: appId, env_id: envId, key: change.key },
          transaction,
        });
      } else {
        const [config, created] = await ConfigItem.findOrCreate({
          where: { app_id: appId, env_id: envId, key: change.key },
          defaults: {
            value: change.newValue,
            value_type: change.valueType,
            description: change.description,
            is_sensitive: change.isSensitive,
            version: 1,
            created_by_id: publisherId,
          },
          transaction,
        });

        if (!created) {
          await config.update(
            {
              value: change.newValue,
              value_type: change.valueType,
              is_sensitive: change.isSensitive,
              version: config.version + 1,
            },
            { transaction }
          );
        }
      }
    }

    await release.update({ publish_status: 'released', completed_at: new Date() }, { transaction });

    await transaction.commit();

    res.json({
      code: 0,
      message: 'Release completed successfully',
      data: {
        releaseId: release.id,
        version,
        changedKeys: configChanges.map((c: any) => c.key),
      },
    });
  } catch (error: any) {
    await transaction.rollback();
    logger.error('Legacy release error:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
}

router.get('/apps/:appId/envs/:envId/releases', authenticate, checkAppPermission('read'), async (req: Request, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const { page = 1, pageSize = 20 } = req.query as any;

    const { count, rows } = await ConfigRelease.findAndCountAll({
      where: { app_id: appId, env_id: envId },
      order: [['created_at', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
    });

    res.json({
      code: 0,
      data: { list: rows, total: count, page: Number(page), pageSize: Number(pageSize) },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get releases error:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/apps/:appId/envs/:envId/releases/:releaseId', authenticate, checkAppPermission('read'), async (req: any, res: Response) => {
  try {
    const { releaseId } = req.params;

    const release = await ConfigRelease.findByPk(releaseId);
    if (!release) {
      return res.status(404).json({ code: 404, message: 'Release not found', data: null });
    }

    const releaseItems = await ConfigReleaseItem.findAll({
      where: { release_id: releaseId },
    });

    res.json({
      code: 0,
      data: {
        release,
        changes: releaseItems,
      },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get release error:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/apps/:appId/envs/:envId/releases/diff', authenticate, checkAppPermission('read'), async (req: any, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const { v1, v2 } = req.query as any;

    const releaseTransactionManager = req.releaseTransactionManager;

    if (releaseTransactionManager) {
      const config1 = await releaseTransactionManager.getConfigAtVersion(appId, envId, v1);
      const config2 = await releaseTransactionManager.getConfigAtVersion(appId, envId, v2);
      const diffs = await releaseTransactionManager.getVersionDiff(appId, envId, v1, v2);

      return res.json({
        code: 0,
        data: { version1: v1, version2: v2, config1, config2, diffs },
        message: 'success',
      });
    }

    const release1 = await ConfigRelease.findOne({ where: { app_id: appId, env_id: envId, version: v1 } });
    const release2 = await ConfigRelease.findOne({ where: { app_id: appId, env_id: envId, version: v2 } });

    if (!release1 || !release2) {
      return res.status(404).json({ code: 404, message: 'Version not found', data: null });
    }

    const allKeys = new Set([...Object.keys(release1.config_snapshot), ...Object.keys(release2.config_snapshot)]);
    const diffs: any[] = [];

    for (const key of allKeys) {
      const val1 = release1.config_snapshot[key];
      const val2 = release2.config_snapshot[key];

      if (val1 === undefined) {
        diffs.push({ key, newValue: val2, type: 'add' });
      } else if (val2 === undefined) {
        diffs.push({ key, oldValue: val1, type: 'delete' });
      } else if (val1 !== val2) {
        diffs.push({ key, oldValue: val1, newValue: val2, type: 'update' });
      }
    }

    res.json({
      code: 0,
      data: { version1: v1, version2: v2, config1: release1.config_snapshot, config2: release2.config_snapshot, diffs },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get release diff error:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/apps/:appId/envs/:envId/releases/:releaseId/rollback', authenticate, checkAppPermission('write'), async (req: any, res: Response) => {
  try {
    const { appId, envId, releaseId } = req.params;

    const release = await ConfigRelease.findByPk(releaseId);
    if (!release) {
      return res.status(404).json({ code: 404, message: 'Release not found', data: null });
    }

    const releaseItems = await ConfigReleaseItem.findAll({ where: { release_id: releaseId } });

    const rollbackChanges = releaseItems.map((item: any) => ({
      key: item.config_key,
      oldValue: item.new_value,
      newValue: item.old_value,
      valueType: item.value_type,
      isSensitive: item.is_sensitive,
      operation: item.operation_type === 'delete' ? 'add' : item.operation_type === 'add' ? 'delete' : 'update',
    }));

    const releaseTransactionManager = req.releaseTransactionManager;

    if (releaseTransactionManager) {
      const prepared = await releaseTransactionManager.prepareRelease(
        appId,
        envId,
        rollbackChanges,
        req.user.id,
        'rollback'
      );

      await releaseTransactionManager.commitRelease(prepared.transactionId, req.longPollChannelPool);

      return res.json({
        code: 0,
        message: 'Rollback completed successfully',
        data: {
          rollbackFrom: release.version,
          rollbackTo: prepared.version,
        },
      });
    }

    res.status(500).json({ code: 500, message: 'Rollback not available', data: null });
  } catch (error: any) {
    logger.error('Rollback release error:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

export default router;