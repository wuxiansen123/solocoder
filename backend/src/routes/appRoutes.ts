import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Op } from 'sequelize';
import { authenticate, checkAppPermission } from '../middleware/auth';
import { App, AppMember, Environment, User } from '../models';
import { AuditLog } from '../models';

const router = Router();

router.get('/', authenticate, async (req: any, res: Response) => {
  try {
    const { page = 1, pageSize = 20, status, search } = req.query;
    const offset = (page - 1) * pageSize;

    let where: any = {};
    if (status) where.status = status;
    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { app_id: { [Op.iLike]: `%${search}%` } },
      ];
    }

    if (req.user.role !== 'admin') {
      const memberships = await AppMember.findAll({
        where: { user_id: req.user.id },
        attributes: ['app_id'],
      });
      const appIds = memberships.map((m) => m.app_id);
      where.id = { [Op.in]: appIds };
    }

    const { count, rows } = await App.findAndCountAll({
      where,
      include: [
        { model: User, as: 'owner', attributes: ['id', 'username', 'full_name'] },
      ],
      order: [['created_at', 'DESC']],
      limit: parseInt(pageSize),
      offset,
    });

    res.json({
      code: 0,
      message: 'Success',
      data: {
        apps: rows,
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total: count,
          totalPages: Math.ceil(count / pageSize),
        },
      },
    });
  } catch (error) {
    console.error('Get apps error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.post(
  '/',
  authenticate,
  [body('app_id').notEmpty(), body('name').notEmpty()],
  async (req: any, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ code: 400, message: 'Validation errors', data: errors.array() });
      }

      const { app_id, name, description } = req.body;

      const existingApp = await App.findOne({ where: { app_id } });
      if (existingApp) {
        return res.status(409).json({ code: 409, message: 'App ID already exists', data: null });
      }

      const app = await App.create({
        app_id,
        name,
        description,
        owner_id: req.user.id,
        status: 'active',
      });

      await AppMember.create({
        app_id: app.id,
        user_id: req.user.id,
        role: 'owner',
      });

      await AuditLog.create({
        operator_id: req.user.id,
        operation_type: 'app_created',
        app_id: app.id,
        operation_details: { app_id, name },
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
      });

      res.status(201).json({ code: 0, message: 'App created successfully', data: { app } });
    } catch (error) {
      console.error('Create app error:', error);
      res.status(500).json({ code: 500, message: 'Internal server error', data: null });
    }
  }
);

router.get('/:appId', authenticate, checkAppPermission('viewer'), async (req: any, res: Response) => {
  try {
    const app = await App.findByPk(req.params.appId, {
      include: [
        { model: User, as: 'owner', attributes: ['id', 'username', 'full_name'] },
      ],
    });

    if (!app) {
      return res.status(404).json({ code: 404, message: 'App not found', data: null });
    }

    res.json({ code: 0, message: 'Success', data: { app } });
  } catch (error) {
    console.error('Get app error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.put(
  '/:appId',
  authenticate,
  checkAppPermission('owner'),
  [body('name').optional().notEmpty()],
  async (req: any, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ code: 400, message: 'Validation errors', data: errors.array() });
      }

      const app = await App.findByPk(req.params.appId);
      if (!app) {
        return res.status(404).json({ code: 404, message: 'App not found', data: null });
      }

      const oldData = app.toJSON();
      await app.update(req.body);

      await AuditLog.create({
        operator_id: req.user.id,
        operation_type: 'app_updated',
        app_id: app.id,
        operation_details: { old: oldData, new: app.toJSON() },
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
      });

      res.json({ code: 0, message: 'App updated successfully', data: { app } });
    } catch (error) {
      console.error('Update app error:', error);
      res.status(500).json({ code: 500, message: 'Internal server error', data: null });
    }
  }
);

router.delete('/:appId', authenticate, checkAppPermission('owner'), async (req: any, res: Response) => {
  try {
    const app = await App.findByPk(req.params.appId);
    if (!app) {
      return res.status(404).json({ code: 404, message: 'App not found', data: null });
    }

    await app.update({ status: 'archived' });

    await AuditLog.create({
      operator_id: req.user.id,
      operation_type: 'app_archived',
      app_id: app.id,
      operation_details: { app_id: app.app_id },
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
    });

    res.json({ code: 0, message: 'App archived successfully', data: null });
  } catch (error) {
    console.error('Archive app error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

export default router;
