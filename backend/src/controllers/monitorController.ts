import { Request, Response } from 'express';
import { Op } from 'sequelize';
import SyncTask from '../models/SyncTask';
import AlertRule from '../models/AlertRule';
import AlertEvent from '../models/AlertEvent';
import DeadLetterQueue from '../models/DeadLetterQueue';
import taskManager from '../services/TaskManager';
import logger from '../utils/logger';

export const getDashboard = async (req: Request, res: Response) => {
  try {
    const totalTasks = await SyncTask.count();
    const runningTasks = await SyncTask.count({ where: { status: 'running' } });
    const pausedTasks = await SyncTask.count({ where: { status: 'paused' } });
    const errorTasks = await SyncTask.count({ where: { status: 'error' } });
    const stoppedTasks = await SyncTask.count({ where: { status: 'stopped' } });

    const runningTaskIds = taskManager.getAllRunningTasks();
    let totalLag = 0;
    let totalTps = 0;
    const taskMetrics: any[] = [];

    for (const taskId of runningTaskIds) {
      const progress = taskManager.getTaskProgress(taskId);
      if (progress) {
        totalLag += progress.currentLag;
        totalTps += progress.currentTps;
        taskMetrics.push({
          taskId,
          lag: progress.currentLag,
          tps: progress.currentTps,
          totalRows: progress.totalRows,
          successRows: progress.successRows,
          failedRows: progress.failedRows,
        });
      }
    }

    const avgLag = runningTaskIds.length > 0 ? totalLag / runningTaskIds.length : 0;

    const recentAlerts = await AlertEvent.findAll({
      where: { status: ['triggered', 'acknowledged'] },
      include: [{ model: SyncTask, as: 'task', attributes: ['id', 'name'] }],
      order: [['triggeredAt', 'DESC']],
      limit: 10,
    });

    const deadLetterCount = await DeadLetterQueue.count({
      where: { status: ['pending', 'retrying'] },
    });

    res.json({
      code: 0,
      data: {
        summary: {
          totalTasks,
          runningTasks,
          pausedTasks,
          errorTasks,
          stoppedTasks,
          averageLag: avgLag,
          totalTps,
          deadLetterCount,
        },
        taskMetrics,
        recentAlerts,
      },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get dashboard error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getTaskMetrics = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const progress = taskManager.getTaskProgress(id);

    if (!progress) {
      return res.json({
        code: 0,
        data: {
          currentLag: 0,
          currentTps: 0,
          totalRows: 0,
          successRows: 0,
          failedRows: 0,
          isRunning: false,
        },
        message: 'success',
      });
    }

    res.json({
      code: 0,
      data: {
        currentLag: progress.currentLag,
        currentTps: progress.currentTps,
        totalRows: progress.totalRows,
        successRows: progress.successRows,
        failedRows: progress.failedRows,
        isRunning: true,
      },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get task metrics error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getAlertRules = async (req: Request, res: Response) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;

    const { count, rows } = await AlertRule.findAndCountAll({
      offset: (Number(page) - 1) * Number(pageSize),
      limit: Number(pageSize),
      order: [['createdAt', 'DESC']],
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
    logger.error('Get alert rules error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const createAlertRule = async (req: Request, res: Response) => {
  try {
    const { name, metric, operator, threshold, notificationType, notificationConfig, enabled } = req.body;

    const rule = await AlertRule.create({
      name,
      metric,
      operator,
      threshold,
      notificationType,
      notificationConfig,
      enabled: enabled !== undefined ? enabled : true,
    });

    res.status(201).json({
      code: 0,
      data: rule,
      message: 'Alert rule created successfully',
    });
  } catch (error: any) {
    logger.error('Create alert rule error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const updateAlertRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, metric, operator, threshold, notificationType, notificationConfig, enabled } = req.body;

    const rule = await AlertRule.findByPk(id);
    if (!rule) {
      return res.status(404).json({
        code: -1,
        message: 'Alert rule not found',
      });
    }

    await rule.update({
      name,
      metric,
      operator,
      threshold,
      notificationType,
      notificationConfig,
      enabled,
    });

    res.json({
      code: 0,
      data: rule,
      message: 'Alert rule updated successfully',
    });
  } catch (error: any) {
    logger.error('Update alert rule error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const deleteAlertRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const rule = await AlertRule.findByPk(id);
    if (!rule) {
      return res.status(404).json({
        code: -1,
        message: 'Alert rule not found',
      });
    }

    await rule.destroy();

    res.json({
      code: 0,
      message: 'Alert rule deleted successfully',
    });
  } catch (error: any) {
    logger.error('Delete alert rule error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getAlertEvents = async (req: Request, res: Response) => {
  try {
    const { status, page = 1, pageSize = 20 } = req.query;
    const where: any = {};
    if (status) where.status = status;

    const { count, rows } = await AlertEvent.findAndCountAll({
      where,
      include: [
        { model: AlertRule, as: 'rule', attributes: ['id', 'name', 'metric'] },
        { model: SyncTask, as: 'task', attributes: ['id', 'name'] },
      ],
      offset: (Number(page) - 1) * Number(pageSize),
      limit: Number(pageSize),
      order: [['triggeredAt', 'DESC']],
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
    logger.error('Get alert events error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const acknowledgeAlert = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const alert = await AlertEvent.findByPk(id);
    if (!alert) {
      return res.status(404).json({
        code: -1,
        message: 'Alert event not found',
      });
    }

    await alert.update({ status: 'acknowledged' });

    res.json({
      code: 0,
      message: 'Alert acknowledged successfully',
    });
  } catch (error: any) {
    logger.error('Acknowledge alert error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const resolveAlert = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const alert = await AlertEvent.findByPk(id);
    if (!alert) {
      return res.status(404).json({
        code: -1,
        message: 'Alert event not found',
      });
    }

    await alert.update({ status: 'resolved', resolvedAt: new Date() });

    res.json({
      code: 0,
      message: 'Alert resolved successfully',
    });
  } catch (error: any) {
    logger.error('Resolve alert error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getDeadLetterQueue = async (req: Request, res: Response) => {
  try {
    const { taskId, status, page = 1, pageSize = 20 } = req.query;
    const where: any = {};
    if (taskId) where.taskId = taskId;
    if (status) where.status = status;

    const { count, rows } = await DeadLetterQueue.findAndCountAll({
      where,
      include: [{ model: SyncTask, as: 'task', attributes: ['id', 'name'] }],
      offset: (Number(page) - 1) * Number(pageSize),
      limit: Number(pageSize),
      order: [['createdAt', 'DESC']],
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
    logger.error('Get dead letter queue error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const retryDeadLetter = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const dlqItem = await DeadLetterQueue.findByPk(id);
    if (!dlqItem) {
      return res.status(404).json({
        code: -1,
        message: 'Dead letter item not found',
      });
    }

    await dlqItem.update({
      status: 'resolved',
      retryCount: dlqItem.retryCount ? dlqItem.retryCount + 1 : 1,
    });

    res.json({
      code: 0,
      message: 'Dead letter item retried successfully',
    });
  } catch (error: any) {
    logger.error('Retry dead letter error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};
