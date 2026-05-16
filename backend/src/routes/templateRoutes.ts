import { Router, Request, Response } from 'express';
import { Op } from 'sequelize';
import { authenticate } from '../middleware/auth';
import { ConfigTemplate, TemplateBinding, App, Environment, ConfigItem, ComplianceReport } from '../models';
import { sequelize } from '../config/database';

const router = Router();

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const { app_type, status, page = 1, pageSize = 20 } = req.query;
    const where: any = {};
    if (app_type) where.app_type = app_type;
    if (status) where.status = status;

    const { count, rows } = await ConfigTemplate.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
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

router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const template = await ConfigTemplate.findByPk(req.params.id);
    if (!template) {
      return res.status(404).json({ code: 404, message: 'Template not found', data: null });
    }

    res.json({ code: 0, data: template, message: 'success' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/', authenticate, async (req: any, res: Response) => {
  try {
    const { name, description, app_type, config_items, version } = req.body;
    const template = await ConfigTemplate.create({
      name,
      description,
      app_type,
      config_items,
      version: version || '1.0.0',
      status: 'draft',
      created_by_id: req.user.id,
    });

    res.json({ code: 0, data: template, message: 'Template created successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.put('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { name, description, app_type, config_items, version, status } = req.body;
    const template = await ConfigTemplate.findByPk(req.params.id);
    if (!template) {
      return res.status(404).json({ code: 404, message: 'Template not found', data: null });
    }

    await template.update({
      name,
      description,
      app_type,
      config_items,
      version,
      status,
    });

    res.json({ code: 0, data: template, message: 'Template updated successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.delete('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const template = await ConfigTemplate.findByPk(req.params.id);
    if (!template) {
      return res.status(404).json({ code: 404, message: 'Template not found', data: null });
    }

    const bindingCount = await TemplateBinding.count({ where: { template_id: req.params.id } });
    if (bindingCount > 0) {
      return res.status(400).json({
        code: 400,
        message: 'Cannot delete template that is bound to applications',
        data: null,
      });
    }

    await template.destroy();
    res.json({ code: 0, data: null, message: 'Template deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/:templateId/apply/:appId', authenticate, async (req: any, res: Response) => {
  const transaction = await sequelize.transaction();
  try {
    const { templateId, appId } = req.params;
    const { sync_strategy = 'manual', envId } = req.body;

    const template = await ConfigTemplate.findByPk(templateId);
    const app = await App.findByPk(appId);

    if (!template || !app) {
      await transaction.rollback();
      return res.status(404).json({ code: 404, message: 'Template or App not found', data: null });
    }

    const existingBinding = await TemplateBinding.findOne({
      where: { template_id: templateId, app_id: appId },
    });

    if (existingBinding) {
      await existingBinding.update({ sync_strategy, template_version: template.version }, { transaction });
    } else {
      await TemplateBinding.create({
        template_id: templateId,
        app_id: appId,
        template_version: template.version,
        sync_strategy,
      }, { transaction });
    }

    const configItems = template.config_items || [];
    const environments = envId
      ? [await Environment.findByPk(envId)]
      : await Environment.findAll({ where: { app_id: appId } });

    for (const env of environments) {
      if (!env) continue;
      for (const item of configItems) {
        const [configItem] = await ConfigItem.findOrCreate({
          where: { app_id: appId, env_id: env.id, key: item.key },
          defaults: {
            value: item.defaultValue || '',
            value_type: item.valueType || 'string',
            description: item.description,
            is_sensitive: item.isSensitive || false,
            version: 1,
            created_by_id: req.user.id,
          },
          transaction,
        });
      }
    }

    await transaction.commit();
    res.json({ code: 0, data: null, message: 'Template applied successfully' });
  } catch (error: any) {
    await transaction.rollback();
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/apps/create-from-template', authenticate, async (req: any, res: Response) => {
  const transaction = await sequelize.transaction();
  try {
    const { templateId, appName, appId, description, ownerId, environments } = req.body;

    const template = await ConfigTemplate.findByPk(templateId);
    if (!template) {
      await transaction.rollback();
      return res.status(404).json({ code: 404, message: 'Template not found', data: null });
    }

    const app = await App.create({
      app_id: appId,
      name: appName,
      description,
      owner_id: ownerId || req.user.id,
      status: 'active',
      health_status: 'unknown',
    }, { transaction });

    await TemplateBinding.create({
      template_id: templateId,
      app_id: app.id,
      template_version: template.version,
      sync_strategy: 'manual',
    }, { transaction });

    const envList = environments || ['dev', 'test', 'prod'];
    for (const envName of envList) {
      const env = await Environment.create({
        app_id: app.id,
        name: envName,
        requires_approval: envName === 'prod',
      }, { transaction });

      const configItems = template.config_items || [];
      for (const item of configItems) {
        await ConfigItem.create({
          app_id: app.id,
          env_id: env.id,
          key: item.key,
          value: item.defaultValue || '',
          value_type: item.valueType || 'string',
          description: item.description,
          is_sensitive: item.isSensitive || false,
          version: 1,
          created_by_id: req.user.id,
        }, { transaction });
      }
    }

    await transaction.commit();
    res.json({ code: 0, data: app, message: 'App created from template successfully' });
  } catch (error: any) {
    await transaction.rollback();
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/:templateId/bindings', authenticate, async (req: Request, res: Response) => {
  try {
    const bindings = await TemplateBinding.findAll({
      where: { template_id: req.params.templateId },
      include: [{ model: App, attributes: ['id', 'app_id', 'name'] }],
    });

    res.json({ code: 0, data: bindings, message: 'success' });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.post('/scan-compliance/:appId/:envId', authenticate, async (req: any, res: Response) => {
  try {
    const { appId, envId } = req.params;

    const binding = await TemplateBinding.findOne({ where: { app_id: appId } });
    if (!binding) {
      return res.status(400).json({ code: 400, message: 'App is not bound to any template', data: null });
    }

    const template = await ConfigTemplate.findByPk(binding.template_id);
    if (!template) {
      return res.status(404).json({ code: 404, message: 'Template not found', data: null });
    }

    const templateItems = template.config_items || [];
    const actualItems = await ConfigItem.findAll({
      where: { app_id: appId, env_id: envId },
      attributes: ['key', 'value', 'value_type', 'is_sensitive'],
    });

    const actualMap = new Map(actualItems.map(item => [item.key, item]));
    const nonCompliantItems: any[] = [];

    for (const templateItem of templateItems) {
      const actualItem = actualMap.get(templateItem.key);
      const reasons: string[] = [];

      if (!actualItem) {
        if (templateItem.required) {
          reasons.push('Missing required configuration item');
        }
      } else {
        if (templateItem.valueType && actualItem.value_type !== templateItem.valueType) {
          reasons.push(`Value type mismatch: expected ${templateItem.valueType}, got ${actualItem.value_type}`);
        }
        if (templateItem.isSensitive && !actualItem.is_sensitive) {
          reasons.push('Should be marked as sensitive');
        }
        if (templateItem.rules) {
          if (templateItem.rules.enum && !templateItem.rules.enum.includes(actualItem.value)) {
            reasons.push(`Value not in allowed enum: ${templateItem.rules.enum.join(', ')}`);
          }
          if (templateItem.rules.min !== undefined && Number(actualItem.value) < templateItem.rules.min) {
            reasons.push(`Value below minimum: ${templateItem.rules.min}`);
          }
          if (templateItem.rules.max !== undefined && Number(actualItem.value) > templateItem.rules.max) {
            reasons.push(`Value above maximum: ${templateItem.rules.max}`);
          }
          if (templateItem.rules.pattern && !new RegExp(templateItem.rules.pattern).test(actualItem.value)) {
            reasons.push(`Value does not match pattern: ${templateItem.rules.pattern}`);
          }
        }
      }

      if (reasons.length > 0) {
        nonCompliantItems.push({
          key: templateItem.key,
          expected: {
            valueType: templateItem.valueType,
            defaultValue: templateItem.defaultValue,
            isSensitive: templateItem.isSensitive,
            rules: templateItem.rules,
          },
          actual: actualItem ? {
            value: actualItem.value,
            valueType: actualItem.value_type,
            isSensitive: actualItem.is_sensitive,
          } : null,
          reasons,
        });
      }
    }

    const compliantCount = templateItems.length - nonCompliantItems.length;
    const complianceRate = templateItems.length > 0
      ? ((compliantCount / templateItems.length) * 100).toFixed(2)
      : 100;

    const report = await ComplianceReport.create({
      app_id: appId,
      env_id: envId,
      template_id: template.id,
      compliance_rate: Number(complianceRate),
      non_compliant_items: nonCompliantItems,
    });

    res.json({
      code: 0,
      data: {
        complianceRate: Number(complianceRate),
        nonCompliantItems,
        report,
      },
      message: 'success',
    });
  } catch (error: any) {
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/reports/:appId/:envId', authenticate, async (req: Request, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const { page = 1, pageSize = 20 } = req.query;

    const { count, rows } = await ComplianceReport.findAndCountAll({
      where: { app_id: appId, env_id: envId },
      order: [['created_at', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
      include: [{ model: ConfigTemplate, attributes: ['id', 'name', 'version'] }],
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
