import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { ClusterGroup, GroupCluster, ConsistencyCheckReport, BatchSyncTask, Environment, ConfigItem, App } from '../models';
import { sequelize } from '../config/database';

const router = Router();

router.get('/groups', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, page = 1, pageSize = 20 } = req.query;
    const where: any = {};
    if (appId) where.app_id = appId;

    const { count, rows } = await ClusterGroup.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
      include: [{ model: App, attributes: ['id', 'app_id', 'name'] }],
    });

    res.json({
      code: 0,
      data: { list: rows, total: count },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/groups/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const group = await ClusterGroup.findByPk(req.params.id, {
      include: [
        { model: App, attributes: ['id', 'app_id', 'name'] },
        {
          model: GroupCluster,
          include: [
            { model: Environment, attributes: ['id', 'name'] },
          ],
        },
      ],
    });

    if (!group) {
      return res.status(404).json({ code: 404, message: 'Cluster group not found', data: null });
    }

    res.json({ code: 0, data: group, message: 'success' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/groups', authenticate, async (req: any, res: Response) => {
  try {
    const { name, description, appId, clusters } = req.body;

    const group = await ClusterGroup.create({
      name,
      description,
      app_id: appId,
      created_by_id: req.user.id,
    });

    if (clusters && clusters.length > 0) {
      await GroupCluster.bulkCreate(
        clusters.map((c: any) => ({
          group_id: group.id,
          env_id: c.envId,
          k8s_cluster_id: c.k8sClusterId,
          is_base: c.isBase || false,
          override_config: c.overrideConfig || {},
          sync_order: c.syncOrder || 0,
        }))
      );
    }

    res.json({ code: 0, data: group, message: 'Cluster group created successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.put('/groups/:id', authenticate, async (req: Request, res: Response) => {
  const transaction = await sequelize.transaction();
  try {
    const { name, description, clusters } = req.body;
    const group = await ClusterGroup.findByPk(req.params.id, { transaction });

    if (!group) {
      await transaction.rollback();
      return res.status(404).json({ code: 404, message: 'Cluster group not found', data: null });
    }

    await group.update({ name, description }, { transaction });

    if (clusters) {
      await GroupCluster.destroy({ where: { group_id: group.id }, transaction });
      await GroupCluster.bulkCreate(
        clusters.map((c: any) => ({
          group_id: group.id,
          env_id: c.envId,
          k8s_cluster_id: c.k8sClusterId,
          is_base: c.isBase || false,
          override_config: c.overrideConfig || {},
          sync_order: c.syncOrder || 0,
        })),
        { transaction }
      );
    }

    await transaction.commit();
    res.json({ code: 0, data: group, message: 'Cluster group updated successfully' });
  } catch (error: any) {
    await transaction.rollback();
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.delete('/groups/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const group = await ClusterGroup.findByPk(req.params.id);
    if (!group) {
      return res.status(404).json({ code: 404, message: 'Cluster group not found', data: null });
    }

    await group.destroy();
    res.json({ code: 0, data: null, message: 'Cluster group deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/groups/:groupId/check-consistency', authenticate, async (req: any, res: Response) => {
  try {
    const { groupId } = req.params;

    const groupClusters = await GroupCluster.findAll({
      where: { group_id: groupId },
      include: [{ model: Environment, attributes: ['id', 'name'] }],
    });

    if (groupClusters.length === 0) {
      return res.status(400).json({ code: 400, message: 'No clusters in group', data: null });
    }

    const baseCluster = groupClusters.find((c: any) => c.is_base) || groupClusters[0];
    const baseConfig = await ConfigItem.findAll({
      where: { app_id: baseCluster.app_id, env_id: baseCluster.env_id },
      attributes: ['key', 'value', 'value_type'],
    });

    const baseConfigMap = new Map(baseConfig.map(item => [item.key, item.value]));
    const clusterStatuses: any[] = [];

    for (const cluster of groupClusters) {
      const clusterConfig = await ConfigItem.findAll({
        where: { app_id: cluster.app_id, env_id: cluster.env_id },
        attributes: ['key', 'value'],
      });

      const clusterConfigMap = new Map(clusterConfig.map(item => [item.key, item.value]));
      let matching = 0;
      const differences: any[] = [];

      for (const [key, baseValue] of baseConfigMap) {
        const clusterValue = clusterConfigMap.get(key);
        if (clusterValue === baseValue) {
          matching++;
        } else {
          differences.push({
            key,
            baseValue,
            clusterValue,
          });
        }
      }

      const consistencyRate = baseConfigMap.size > 0
        ? ((matching / baseConfigMap.size) * 100).toFixed(2)
        : 100;

      clusterStatuses.push({
        envId: cluster.env_id,
        envName: (cluster as any).Environment?.name,
        isBase: cluster.is_base,
        consistencyRate: Number(consistencyRate),
        matchingCount: matching,
        totalCount: baseConfigMap.size,
        differences,
      });
    }

    const overallRate = clusterStatuses.length > 0
      ? (clusterStatuses.reduce((sum: number, c: any) => sum + c.consistencyRate, 0) / clusterStatuses.length).toFixed(2)
      : 100;

    const report = await ConsistencyCheckReport.create({
      group_id: groupId,
      baseline_config: Object.fromEntries(baseConfigMap),
      cluster_statuses: clusterStatuses,
      overall_consistency_rate: Number(overallRate),
    });

    res.json({
      code: 0,
      data: {
        overallConsistencyRate: Number(overallRate),
        clusterStatuses,
        report,
      },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/groups/:groupId/reports', authenticate, async (req: Request, res: Response) => {
  try {
    const { groupId } = req.params;
    const { page = 1, pageSize = 20 } = req.query;

    const { count, rows } = await ConsistencyCheckReport.findAndCountAll({
      where: { group_id: groupId },
      order: [['check_time', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
    });

    res.json({
      code: 0,
      data: { list: rows, total: count },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/groups/:groupId/sync', authenticate, async (req: any, res: Response) => {
  const transaction = await sequelize.transaction();
  try {
    const { groupId } = req.params;
    const { configKeys, phaseStrategy = {} } = req.body;

    const groupClusters = await GroupCluster.findAll({
      where: { group_id: groupId },
      order: [['sync_order', 'ASC']],
      transaction,
    });

    if (groupClusters.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ code: 400, message: 'No clusters in group', data: null });
    }

    const baseCluster = groupClusters.find((c: any) => c.is_base) || groupClusters[0];
    const baseConfig = await ConfigItem.findAll({
      where: {
        app_id: baseCluster.app_id,
        env_id: baseCluster.env_id,
        ...(configKeys && configKeys.length > 0 && { key: configKeys }),
      },
      transaction,
    });

    const task = await BatchSyncTask.create({
      group_id: groupId,
      config_keys: configKeys || baseConfig.map(c => c.key),
      phase_strategy: phaseStrategy,
      current_phase: 0,
      status: 'running',
      started_by_id: req.user.id,
      started_at: new Date(),
    }, { transaction });

    const results: any[] = [];

    for (const cluster of groupClusters) {
      if (cluster.is_base) continue;

      try {
        const clusterConfigMap = new Map(
          (await ConfigItem.findAll({
            where: { app_id: cluster.app_id, env_id: cluster.env_id },
            attributes: ['key', 'id', 'version'],
            transaction,
          })).map((item: any) => [item.key, item])
        );

        let updated = 0;
        let created = 0;

        for (const configItem of baseConfig) {
          const existing = clusterConfigMap.get(configItem.key);
          if (existing) {
            await ConfigItem.update(
              { value: configItem.value, version: existing.version + 1 },
              { where: { id: existing.id }, transaction }
            );
            updated++;
          } else {
            await ConfigItem.create({
              app_id: cluster.app_id,
              env_id: cluster.env_id,
              key: configItem.key,
              value: configItem.value,
              value_type: configItem.value_type,
              description: configItem.description,
              is_sensitive: configItem.is_sensitive,
              version: 1,
              created_by_id: req.user.id,
            }, { transaction });
            created++;
          }
        }

        results.push({
          envId: cluster.env_id,
          success: true,
          updated,
          created,
        });
      } catch (err: any) {
        results.push({
          envId: cluster.env_id,
          success: false,
          error: err.message,
        });
      }
    }

    const successCount = results.filter((r: any) => r.success).length;
    const failedCount = results.filter((r: any) => !r.success).length;

    await task.update({
      status: failedCount === 0 ? 'completed' : 'failed',
      results,
      completed_at: new Date(),
    }, { transaction });

    await transaction.commit();
    res.json({
      code: 0,
      data: {
        task,
        successCount,
        failedCount,
        results,
      },
      message: 'success',
    });
  } catch (error: any) {
    await transaction.rollback();
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/sync-tasks/:groupId', authenticate, async (req: Request, res: Response) => {
  try {
    const { groupId } = req.params;
    const { page = 1, pageSize = 20 } = req.query;

    const { count, rows } = await BatchSyncTask.findAndCountAll({
      where: { group_id: groupId },
      order: [['created_at', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
    });

    res.json({
      code: 0,
      data: { list: rows, total: count },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

export default router;
