import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { authenticate, checkAppPermission } from '../middleware/auth';
import { Environment, AuditLog } from '../models';

const router = Router();

router.get('/apps/:appId/environments', authenticate, checkAppPermission('viewer'), async (req: any, res: Response) => {
  try {
    const environments = await Environment.findAll({
      where: { app_id: req.params.appId },
      include: [{ model: Environment, as: 'parent' }],
      order: [['name', 'ASC']],
    });

    res.json({ code: 0, message: 'Success', data: { environments } });
  } catch (error) {
    console.error('Get environments error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.post(
  '/apps/:appId/environments',
  authenticate,
  checkAppPermission('owner'),
  [body('name').isIn(['dev', 'test', 'staging', 'prod'])],
  async (req: any, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ code: 400, message: 'Validation errors', data: errors.array() });
      }

      const { appId } = req.params;
      const { name, deployment_regions, parent_env_id, requires_approval } = req.body;

      const existingEnv = await Environment.findOne({
        where: { app_id: appId, name },
      });

      if (existingEnv) {
        return res.status(409).json({
          code: 409,
          message: 'Environment already exists for this app',
          data: null,
        });
      }

      const environment = await Environment.create({
        app_id: appId,
        name,
        deployment_regions,
        parent_env_id,
        requires_approval,
      });

      await AuditLog.create({
        operator_id: req.user.id,
        operation_type: 'environment_created',
        app_id: appId,
        env_id: environment.id,
        operation_details: { name },
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
      });

      res.status(201).json({
        code: 0,
        message: 'Environment created successfully',
        data: { environment },
      });
    } catch (error) {
      console.error('Create environment error:', error);
      res.status(500).json({ code: 500, message: 'Internal server error', data: null });
    }
  }
);

router.get('/environments/:envId', authenticate, async (req: any, res: Response) => {
  try {
    const environment = await Environment.findByPk(req.params.envId, {
      include: [{ model: Environment, as: 'parent' }, { model: Environment, as: 'children' }],
    });

    if (!environment) {
      return res.status(404).json({ code: 404, message: 'Environment not found', data: null });
    }

    res.json({ code: 0, message: 'Success', data: { environment } });
  } catch (error) {
    console.error('Get environment error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.put(
  '/environments/:envId',
  authenticate,
  async (req: any, res: Response) => {
    try {
      const environment = await Environment.findByPk(req.params.envId);
      if (!environment) {
        return res.status(404).json({ code: 404, message: 'Environment not found', data: null });
      }

      const oldData = environment.toJSON();
      await environment.update(req.body);

      await AuditLog.create({
        operator_id: req.user.id,
        operation_type: 'environment_updated',
        app_id: environment.app_id,
        env_id: environment.id,
        operation_details: { old: oldData, new: environment.toJSON() },
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
      });

      res.json({
        code: 0,
        message: 'Environment updated successfully',
        data: { environment },
      });
    } catch (error) {
      console.error('Update environment error:', error);
      res.status(500).json({ code: 500, message: 'Internal server error', data: null });
    }
  }
);

router.delete('/environments/:envId', authenticate, async (req: any, res: Response) => {
  try {
    const environment = await Environment.findByPk(req.params.envId);
    if (!environment) {
      return res.status(404).json({ code: 404, message: 'Environment not found', data: null });
    }

    await environment.destroy();

    await AuditLog.create({
      operator_id: req.user.id,
      operation_type: 'environment_deleted',
      app_id: environment.app_id,
      env_id: environment.id,
      operation_details: { name: environment.name },
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
    });

    res.json({ code: 0, message: 'Environment deleted successfully', data: null });
  } catch (error) {
    console.error('Delete environment error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

export default router;
