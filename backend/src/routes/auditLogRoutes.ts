import { Router, Request, Response } from 'express';
import { Op } from 'sequelize';
import { authenticate } from '../middleware/auth';
import { AuditLog, User } from '../models';

const router = Router();

router.get('/audit-logs', authenticate, async (req: any, res: Response) => {
  try {
    const {
      page = 1,
      pageSize = 20,
      app_id,
      env_id,
      operation_type,
      operator_id,
      start_date,
      end_date,
    } = req.query;

    const offset = (page - 1) * pageSize;

    let where: any = {};
    if (app_id) where.app_id = app_id;
    if (env_id) where.env_id = env_id;
    if (operation_type) where.operation_type = operation_type;
    if (operator_id) where.operator_id = operator_id;
    if (start_date || end_date) {
      where.created_at = {};
      if (start_date) where.created_at[Op.gte] = new Date(start_date as string);
      if (end_date) where.created_at[Op.lte] = new Date(end_date as string);
    }

    if (req.user.role !== 'admin') {
    }

    const { count, rows } = await AuditLog.findAndCountAll({
      where,
      include: [{ model: User, as: 'operator', attributes: ['id', 'username', 'full_name'] }],
      order: [['created_at', 'DESC']],
      limit: parseInt(pageSize as string),
      offset,
    });

    res.json({
      code: 0,
      message: 'Success',
      data: {
        logs: rows,
        pagination: {
          page: parseInt(page as string),
          pageSize: parseInt(pageSize as string),
          total: count,
          totalPages: Math.ceil(count / parseInt(pageSize as string)),
        },
      },
    });
  } catch (error) {
    console.error('Get audit logs error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.get('/audit-logs/:id', authenticate, async (req: any, res: Response) => {
  try {
    const log = await AuditLog.findByPk(req.params.id, {
      include: [{ model: User, as: 'operator', attributes: ['id', 'username', 'full_name'] }],
    });

    if (!log) {
      return res.status(404).json({ code: 404, message: 'Audit log not found', data: null });
    }

    res.json({ code: 0, message: 'Success', data: { log } });
  } catch (error) {
    console.error('Get audit log error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

export default router;
