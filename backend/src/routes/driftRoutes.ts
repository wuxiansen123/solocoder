import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { ConfigDrift, InstanceSnapshot, SelfHealingPolicy, ConfigItem, App, Environment } from '../models';
import { sequelize } from '../config/database';
import { Op } from 'sequelize';

const router = Router();

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, envId, status, driftType, page = 1, pageSize = 20 } = req.query;
    const where: any = {};
    if (appId) where.app_id = appId;
    if (envId) where.env_id = envId;
    if (status) where.status = status;
    if (driftType) where.drift_type = driftType;

    const { count, rows } = await ConfigDrift.findAndCountAll({
      where,
      order: [['detection_time', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
      include: [
        { model: App, attributes: ['id', 'app_id', 'name'] },
        { model: Environment, attributes: ['id', 'name'] },
      ],
    });

    res.json({
      code: 0,
      data: {
        list: rows,
        total: count,
        page: Number(page),
        pageSize: Number(pageSize),
      },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/statistics', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId } = req.query;
    const where: any = {};
    if (appId) where.app_id = appId;

    const total = await ConfigDrift.count({ where });
    const resolved = await ConfigDrift.count({ where: { ...where, status: 'resolved' } });
    const byType = await ConfigDrift.findAll({
      where,
      attributes: ['drift_type', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
      group: ['drift_type'],
    });

    const selfHealingSuccess = await ConfigDrift.count({
      where: { ...where, self_healing_attempted: true, status: 'resolved' },
    });
    const selfHealingTotal = await ConfigDrift.count({
      where: { ...where, self_healing_attempted: true },
    });
    const selfHealingRate = selfHealingTotal > 0 ? (selfHealingSuccess / selfHealingTotal * 100).toFixed(2) : 0;

    res.json({
      code: 0,
      data: {
        total,
        resolved,
        unresolved: total - resolved,
        byType: byType.map((item: any) => ({
          type: item.drift_type,
          count: item.get('count'),
        })),
        selfHealingRate: Number(selfHealingRate),
        selfHealingSuccess,
        selfHealingTotal,
      },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const drift = await ConfigDrift.findByPk(req.params.id, {
      include: [
        { model: App, attributes: ['id', 'app_id', 'name'] },
        { model: Environment, attributes: ['id', 'name'] },
      ],
    });
    if (!drift) {
      return res.status(404).json({ code: 404, message: 'Drift not found', data: null });
    }

    res.json({ code: 0, data: drift, message: 'success' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/:id/resolve', authenticate, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const drift = await ConfigDrift.findByPk(id);
    if (!drift) {
      return res.status(404).json({ code: 404, message: 'Drift not found', data: null });
    }

    await drift.update({
      status: 'resolved',
      resolution_time: new Date(),
      resolved_by_id: req.user.id,
    });

    res.json({ code: 0, data: null, message: 'Drift marked as resolved' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/:id/ignore', authenticate, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const drift = await ConfigDrift.findByPk(id);
    if (!drift) {
      return res.status(404).json({ code: 404, message: 'Drift not found', data: null });
    }

    await drift.update({ status: 'ignored' });
    res.json({ code: 0, data: null, message: 'Drift marked as ignored' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/instances/:appId/snapshot', async (req: Request, res: Response) => {
  try {
    const { appId } = req.params;
    const { instanceId, envId, configSnapshot } = req.body;

    const app = await App.findByPk(appId);
    if (!app) {
      return res.status(404).json({ code: 404, message: 'App not found', data: null });
    }

    const env = await Environment.findByPk(envId);
    if (!env || env.app_id !== appId) {
      return res.status(404).json({ code: 404, message: 'Environment not found', data: null });
    }

    await InstanceSnapshot.create({
      app_id: appId,
      instance_id: instanceId,
      env_id: envId,
      config_snapshot: configSnapshot,
    });

    res.json({ code: 0, data: null, message: 'Snapshot recorded successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/instances/:appId/snapshots', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId } = req.params;
    const { instanceId, page = 1, pageSize = 20 } = req.query;
    const where: any = { app_id: appId };
    if (instanceId) where.instance_id = instanceId;

    const { count, rows } = await InstanceSnapshot.findAndCountAll({
      where,
      order: [['snapshot_time', 'DESC']],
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

router.post('/detect/:appId/:envId', authenticate, async (req: Request, res: Response) => {
  const transaction = await sequelize.transaction();
  try {
    const { appId, envId } = req.params;
    const { instanceId } = req.body;

    const expectedConfig = await ConfigItem.findAll({
      where: { app_id: appId, env_id: envId },
      attributes: ['key', 'value', 'is_sensitive'],
      transaction,
    });

    const latestSnapshot = await InstanceSnapshot.findOne({
      where: { app_id: appId, env_id: envId, instance_id: instanceId },
      order: [['snapshot_time', 'DESC']],
      transaction,
    });

    if (!latestSnapshot) {
      await transaction.rollback();
      return res.status(400).json({ code: 400, message: 'No snapshot found for instance', data: null });
    }

    const expectedMap = new Map(expectedConfig.map(item => [item.key, item]));
    const actualMap = new Map(Object.entries(latestSnapshot.config_snapshot || {}));
    const drifts: any[] = [];

    for (const [key, expectedItem] of expectedMap) {
      const actualValue = actualMap.get(key);
      if (actualValue === undefined) {
        drifts.push({
          app_id: appId,
          instance_id: instanceId,
          env_id: envId,
          config_key: key,
          expected_value: expectedItem.value,
          actual_value: null,
          drift_type: 'missing',
          status: 'detected',
        });
      } else if (String(actualValue) !== String(expectedItem.value)) {
        drifts.push({
          app_id: appId,
          instance_id: instanceId,
          env_id: envId,
          config_key: key,
          expected_value: expectedItem.is_sensitive ? '******' : expectedItem.value,
          actual_value: expectedItem.is_sensitive ? '******' : String(actualValue),
          drift_type: 'value',
          status: 'detected',
        });
      }
    }

    for (const [key] of actualMap) {
      if (!expectedMap.has(key)) {
        drifts.push({
          app_id: appId,
          instance_id: instanceId,
          env_id: envId,
          config_key: key,
          expected_value: null,
          actual_value: String(actualMap.get(key)),
          drift_type: 'extra',
          status: 'detected',
        });
      }
    }

    if (drifts.length > 0) {
      await ConfigDrift.bulkCreate(drifts, { transaction });
    }

    await transaction.commit();
    res.json({
      code: 0,
      data: {
        driftCount: drifts.length,
        drifts,
      },
      message: 'success',
    });
  } catch (error: any) {
    await transaction.rollback();
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/policies/:appId/:envId', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const policy = await SelfHealingPolicy.findOne({
      where: { app_id: appId, env_id: envId },
    });

    res.json({ code: 0, data: policy, message: 'success' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.put('/policies/:appId/:envId', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const { strategy, driftTypes, maxAttempts, cooldownMinutes, enabled } = req.body;

    const [policy] = await SelfHealingPolicy.findOrCreate({
      where: { app_id: appId, env_id: envId },
      defaults: {
        strategy: strategy || 'manual',
        drift_types: driftTypes || ['value', 'extra', 'missing'],
        max_attempts: maxAttempts || 3,
        cooldown_minutes: cooldownMinutes || 60,
        enabled: enabled !== undefined ? enabled : true,
      },
    });

    if (strategy !== undefined || driftTypes !== undefined || maxAttempts !== undefined || cooldownMinutes !== undefined || enabled !== undefined) {
      await policy.update({
        strategy,
        drift_types: driftTypes,
        max_attempts: maxAttempts,
        cooldown_minutes: cooldownMinutes,
        enabled,
      });
    }

    res.json({ code: 0, data: policy, message: 'Policy updated successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

export default router;
