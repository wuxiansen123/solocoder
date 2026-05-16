import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Op } from 'sequelize';
import { authenticate, checkAppPermission } from '../middleware/auth';
import { ConfigItem, ConfigGroup, Environment, AuditLog } from '../models';
import { validateConfigValue, resolveConfigReferences, maskSensitiveValue } from '../utils/configUtils';

const router = Router();

router.get('/apps/:appId/envs/:envId/configs', authenticate, checkAppPermission('viewer'), async (req: any, res: Response) => {
  try {
    const { appId, envId } = req.params;
    const { group_id, search, key } = req.query;

    let where: any = { app_id: appId, env_id: envId };
    if (group_id) where.group_id = group_id;
    if (key) where.key = key;
    if (search) where.key = { [Op.iLike]: `%${search}%` };

    const configs = await ConfigItem.findAll({
      where,
      include: [{ model: ConfigGroup, as: 'group' }],
      order: [['key', 'ASC']],
    });

    const maskedConfigs = configs.map((config) => {
      const configData = config.toJSON();
      if (configData.is_sensitive) {
        configData.value = maskSensitiveValue();
      }
      return configData;
    });

    res.json({ code: 0, message: 'Success', data: { configs: maskedConfigs } });
  } catch (error) {
    console.error('Get configs error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.post(
  '/apps/:appId/envs/:envId/configs',
  authenticate,
  checkAppPermission('owner'),
  [body('key').notEmpty(), body('value_type').isIn(['string', 'int', 'float', 'bool', 'json', 'yaml', 'properties'])],
  async (req: any, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ code: 400, message: 'Validation errors', data: errors.array() });
      }

      const { appId, envId } = req.params;
      const { key, value, value_type, description, validation_rules, is_sensitive, tags, group_id } = req.body;

      const existingConfig = await ConfigItem.findOne({
        where: { app_id: appId, env_id: envId, key },
      });

      if (existingConfig) {
        return res.status(409).json({ code: 409, message: 'Config key already exists', data: null });
      }

      if (validation_rules) {
        const validationResult = validateConfigValue(value, value_type, validation_rules);
        if (!validationResult.valid) {
          return res.status(400).json({
            code: 400,
            message: validationResult.error,
            data: null,
          });
        }
      }

      const config = await ConfigItem.create({
        app_id: appId,
        env_id: envId,
        key,
        value,
        value_type,
        description,
        validation_rules,
        is_sensitive: is_sensitive || false,
        tags: tags || [],
        group_id,
        created_by_id: req.user.id,
        version: 1,
      });

      await AuditLog.create({
        operator_id: req.user.id,
        operation_type: 'config_created',
        app_id: appId,
        env_id: envId,
        operation_details: { key, value_type },
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
      });

      const configData = config.toJSON();
      if (configData.is_sensitive) {
        configData.value = maskSensitiveValue();
      }

      res.status(201).json({
        code: 0,
        message: 'Config created successfully',
        data: { config: configData },
      });
    } catch (error) {
      console.error('Create config error:', error);
      res.status(500).json({ code: 500, message: 'Internal server error', data: null });
    }
  }
);

router.put(
  '/configs/:configId',
  authenticate,
  async (req: any, res: Response) => {
    try {
      const config = await ConfigItem.findByPk(req.params.configId);
      if (!config) {
        return res.status(404).json({ code: 404, message: 'Config not found', data: null });
      }

      const { value, value_type, description, validation_rules, is_sensitive, tags, group_id } = req.body;

      if (value !== undefined && validation_rules) {
        const validationResult = validateConfigValue(value, value_type || config.value_type, validation_rules);
        if (!validationResult.valid) {
          return res.status(400).json({
            code: 400,
            message: validationResult.error,
            data: null,
          });
        }
      }

      const oldData = config.toJSON();
      const newVersion = config.version + 1;

      await config.update({
        value,
        value_type,
        description,
        validation_rules,
        is_sensitive,
        tags,
        group_id,
        version: newVersion,
      });

      await AuditLog.create({
        operator_id: req.user.id,
        operation_type: 'config_updated',
        app_id: config.app_id,
        env_id: config.env_id,
        operation_details: { key: config.key, old_version: config.version, new_version: newVersion },
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
      });

      const configData = config.toJSON();
      if (configData.is_sensitive) {
        configData.value = maskSensitiveValue();
      }

      res.json({
        code: 0,
        message: 'Config updated successfully',
        data: { config: configData },
      });
    } catch (error) {
      console.error('Update config error:', error);
      res.status(500).json({ code: 500, message: 'Internal server error', data: null });
    }
  }
);

router.delete('/configs/:configId', authenticate, async (req: any, res: Response) => {
  try {
    const config = await ConfigItem.findByPk(req.params.configId);
    if (!config) {
      return res.status(404).json({ code: 404, message: 'Config not found', data: null });
    }

    const key = config.key;
    await config.destroy();

    await AuditLog.create({
      operator_id: req.user.id,
      operation_type: 'config_deleted',
      app_id: config.app_id,
      env_id: config.env_id,
      operation_details: { key },
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
    });

    res.json({ code: 0, message: 'Config deleted successfully', data: null });
  } catch (error) {
    console.error('Delete config error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.get('/apps/:appId/envs/:envId/configs/resolved', authenticate, checkAppPermission('viewer'), async (req: any, res: Response) => {
  try {
    const { appId, envId } = req.params;

    const configs = await ConfigItem.findAll({
      where: { app_id: appId, env_id: envId },
    });

    const configMap: Record<string, string | null> = {};
    configs.forEach((config) => {
      configMap[config.key] = config.is_sensitive ? config.getDecryptedValue() : config.value;
    });

    try {
      const resolvedConfigs = resolveConfigReferences(configMap);
      res.json({ code: 0, message: 'Success', data: { configs: resolvedConfigs } });
    } catch (error: any) {
      res.status(400).json({ code: 400, message: error.message, data: null });
    }
  } catch (error) {
    console.error('Resolve configs error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

export default router;
