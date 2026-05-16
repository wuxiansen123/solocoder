import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { ConfigDependency, ChangeRiskAssessment, App, Environment, ConfigItem } from '../models';
import { sequelize } from '../config/database';

const router = Router();

router.get('/graph/:appId/:envId', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, envId } = req.params;

    const dependencies = await ConfigDependency.findAll({
      where: {
        [sequelize.Op.or]: [
          { app_id: appId, env_id: envId },
          { dependent_app_id: appId },
        ],
      },
    });

    const configItems = await ConfigItem.findAll({
      where: { app_id: appId, env_id: envId },
      attributes: ['key', 'value_type', 'is_sensitive'],
    });

    const nodes = new Map();
    const edges: any[] = [];

    configItems.forEach(item => {
      nodes.set(`${appId}:${item.key}`, {
        id: `${appId}:${item.key}`,
        label: item.key,
        type: 'config',
        appId,
        valueType: item.value_type,
        isSensitive: item.is_sensitive,
      });
    });

    dependencies.forEach(dep => {
      const sourceId = `${dep.app_id}:${dep.config_key}`;
      const targetId = `${dep.dependent_app_id}:${dep.dependent_config_key || 'app'}`;

      if (!nodes.has(sourceId)) {
        nodes.set(sourceId, {
          id: sourceId,
          label: dep.config_key,
          type: 'config',
          appId: dep.app_id,
        });
      }

      if (!nodes.has(targetId)) {
        nodes.set(targetId, {
          id: targetId,
          label: dep.dependent_config_key || 'Application',
          type: dep.dependent_config_key ? 'config' : 'app',
          appId: dep.dependent_app_id,
        });
      }

      edges.push({
        source: sourceId,
        target: targetId,
        type: dep.dependency_type,
      });
    });

    res.json({
      code: 0,
      data: {
        nodes: Array.from(nodes.values()),
        edges,
      },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/', authenticate, async (req: any, res: Response) => {
  try {
    const { appId, envId, configKey, dependentAppId, dependentConfigKey, dependencyType, description } = req.body;

    const dependency = await ConfigDependency.create({
      app_id: appId,
      env_id: envId,
      config_key: configKey,
      dependent_app_id: dependentAppId,
      dependent_config_key: dependentConfigKey,
      dependency_type: dependencyType,
      description,
    });

    res.json({ code: 0, data: dependency, message: 'Dependency created successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.delete('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const dependency = await ConfigDependency.findByPk(req.params.id);
    if (!dependency) {
      return res.status(404).json({ code: 404, message: 'Dependency not found', data: null });
    }

    await dependency.destroy();
    res.json({ code: 0, data: null, message: 'Dependency deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/:appId/:envId', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const { configKey, dependencyType } = req.query;
    const where: any = { app_id: appId, env_id: envId };
    if (configKey) where.config_key = configKey;
    if (dependencyType) where.dependency_type = dependencyType;

    const dependencies = await ConfigDependency.findAll({
      where,
      include: [
        { model: App, as: 'sourceApp', attributes: ['id', 'app_id', 'name'] },
        { model: App, as: 'dependentApp', attributes: ['id', 'app_id', 'name'] },
      ],
    });

    res.json({ code: 0, data: dependencies, message: 'success' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/impact-analysis', authenticate, async (req: any, res: Response) => {
  try {
    const { appId, envId, configKeys } = req.body;

    const allDependencies = await ConfigDependency.findAll();

    const affectedApps = new Set<string>();
    const affectedConfigs: any[] = [];
    const riskFactors: string[] = [];

    const visited = new Set<string>();
    const queue = [...configKeys.map((key: string) => `${appId}:${key}`)];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);

      const [currentAppId, currentConfigKey] = current.split(':');
      affectedApps.add(currentAppId);

      for (const dep of allDependencies) {
        const sourceKey = `${dep.app_id}:${dep.config_key}`;
        const targetKey = `${dep.dependent_app_id}:${dep.dependent_config_key || 'app'}`;

        if (sourceKey === current && !visited.has(targetKey)) {
          queue.push(targetKey);
          affectedConfigs.push({
            appId: dep.dependent_app_id,
            configKey: dep.dependent_config_key,
            dependencyType: dep.dependency_type,
            path: [...visited, targetKey],
          });
          affectedApps.add(dep.dependent_app_id);
        }
      }
    }

    const configItems = await ConfigItem.findAll({
      where: { app_id: appId, env_id: envId, key: configKeys },
      attributes: ['key', 'is_sensitive'],
    });

    const hasSensitiveConfig = configItems.some(item => item.is_sensitive);
    if (hasSensitiveConfig) {
      riskFactors.push('Contains sensitive configuration');
    }

    if (affectedApps.size > 5) {
      riskFactors.push('Affects multiple applications');
    }

    const hardDependencies = affectedConfigs.filter((c: any) => c.dependencyType === 'hard').length;
    if (hardDependencies > 0) {
      riskFactors.push(`Contains ${hardDependencies} hard dependencies`);
    }

    const riskScore = Math.min(100, (
      (affectedApps.size * 10) +
      (affectedConfigs.length * 5) +
      (hasSensitiveConfig ? 30 : 0) +
      (hardDependencies > 0 ? 20 : 0)
    ));

    let riskLevel: string;
    if (riskScore >= 80) riskLevel = 'critical';
    else if (riskScore >= 60) riskLevel = 'high';
    else if (riskScore >= 30) riskLevel = 'medium';
    else riskLevel = 'low';

    const assessment = await ChangeRiskAssessment.create({
      app_id: appId,
      env_id: envId,
      config_keys: configKeys,
      affected_apps: Array.from(affectedApps),
      affected_instances: affectedConfigs.length,
      risk_level: riskLevel,
      risk_score: riskScore,
      risk_factors: riskFactors,
      requires_approval: riskLevel === 'high' || riskLevel === 'critical',
      assessed_by_id: req.user.id,
    });

    res.json({
      code: 0,
      data: {
        riskLevel,
        riskScore,
        riskFactors,
        requiresApproval: riskLevel === 'high' || riskLevel === 'critical',
        affectedApps: Array.from(affectedApps),
        affectedConfigs,
        assessment,
      },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/assessments/:appId/:envId', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const { page = 1, pageSize = 20 } = req.query;

    const { count, rows } = await ChangeRiskAssessment.findAndCountAll({
      where: { app_id: appId, env_id: envId },
      order: [['assessed_at', 'DESC']],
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
