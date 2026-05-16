import { Request, Response } from 'express';
import { Op } from 'sequelize';
import SyncTask from '../models/SyncTask';
import TaskExecution from '../models/TaskExecution';
import DataSource from '../models/DataSource';
import taskManager from '../services/TaskManager';
import logger from '../utils/logger';

export const createSyncTask = async (req: Request, res: Response) => {
  try {
    const {
      name,
      sourceDataSourceId,
      targetDataSourceId,
      sourceObjectName,
      targetObjectName,
      syncType,
      fieldMapping,
      transformRules,
      scheduleConfig,
    } = req.body;

    const syncTask = await SyncTask.create({
      name,
      sourceDataSourceId,
      targetDataSourceId,
      sourceObjectName,
      targetObjectName,
      syncType,
      fieldMapping,
      transformRules,
      scheduleConfig,
    });

    res.status(201).json({
      code: 0,
      data: syncTask,
      message: 'Sync task created successfully',
    });
  } catch (error: any) {
    logger.error('Create sync task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getSyncTasks = async (req: Request, res: Response) => {
  try {
    const { status, syncType, page = 1, pageSize = 20 } = req.query;
    const where: any = {};
    if (status) where.status = status;
    if (syncType) where.syncType = syncType;

    const { count, rows } = await SyncTask.findAndCountAll({
      where,
      include: [
        { model: DataSource, as: 'sourceDataSource', attributes: ['id', 'name', 'type'] },
        { model: DataSource, as: 'targetDataSource', attributes: ['id', 'name', 'type'] },
      ],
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
    logger.error('Get sync tasks error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getSyncTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const syncTask = await SyncTask.findByPk(id, {
      include: [
        { model: DataSource, as: 'sourceDataSource' },
        { model: DataSource, as: 'targetDataSource' },
      ],
    });
    if (!syncTask) {
      return res.status(404).json({
        code: -1,
        message: 'Sync task not found',
      });
    }
    res.json({
      code: 0,
      data: syncTask,
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get sync task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const updateSyncTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      sourceDataSourceId,
      targetDataSourceId,
      sourceObjectName,
      targetObjectName,
      syncType,
      fieldMapping,
      transformRules,
      scheduleConfig,
    } = req.body;

    const syncTask = await SyncTask.findByPk(id);
    if (!syncTask) {
      return res.status(404).json({
        code: -1,
        message: 'Sync task not found',
      });
    }

    if (syncTask.status === 'running') {
      return res.status(400).json({
        code: -1,
        message: 'Cannot update a running task',
      });
    }

    await syncTask.update({
      name,
      sourceDataSourceId,
      targetDataSourceId,
      sourceObjectName,
      targetObjectName,
      syncType,
      fieldMapping,
      transformRules,
      scheduleConfig,
    });

    res.json({
      code: 0,
      data: syncTask,
      message: 'Sync task updated successfully',
    });
  } catch (error: any) {
    logger.error('Update sync task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const deleteSyncTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const syncTask = await SyncTask.findByPk(id);
    if (!syncTask) {
      return res.status(404).json({
        code: -1,
        message: 'Sync task not found',
      });
    }

    if (syncTask.status === 'running') {
      return res.status(400).json({
        code: -1,
        message: 'Cannot delete a running task',
      });
    }

    await syncTask.destroy();
    res.json({
      code: 0,
      message: 'Sync task deleted successfully',
    });
  } catch (error: any) {
    logger.error('Delete sync task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const startTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const syncTask = await SyncTask.findByPk(id);
    if (!syncTask) {
      return res.status(404).json({
        code: -1,
        message: 'Sync task not found',
      });
    }

    if (!['idle', 'stopped', 'paused', 'error'].includes(syncTask.status)) {
      return res.status(400).json({
        code: -1,
        message: 'Task is not in a startable state',
      });
    }

    await TaskExecution.create({
      taskId: id,
      startTime: new Date(),
      status: 'running',
    });

    taskManager.startTask(id).catch(async (error) => {
      logger.error(`Task ${id} execution error:`, error);
      await syncTask.update({ status: 'error' });
    });

    await syncTask.update({ status: 'running' });

    res.json({
      code: 0,
      data: syncTask,
      message: 'Task started successfully',
    });
  } catch (error: any) {
    logger.error('Start task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const pauseTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const syncTask = await SyncTask.findByPk(id);
    if (!syncTask) {
      return res.status(404).json({
        code: -1,
        message: 'Sync task not found',
      });
    }

    if (syncTask.status !== 'running') {
      return res.status(400).json({
        code: -1,
        message: 'Only running tasks can be paused',
      });
    }

    await taskManager.pauseTask(id);
    await syncTask.update({ status: 'paused' });

    res.json({
      code: 0,
      data: syncTask,
      message: 'Task paused successfully',
    });
  } catch (error: any) {
    logger.error('Pause task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const resumeTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const syncTask = await SyncTask.findByPk(id);
    if (!syncTask) {
      return res.status(404).json({
        code: -1,
        message: 'Sync task not found',
      });
    }

    if (syncTask.status !== 'paused') {
      return res.status(400).json({
        code: -1,
        message: 'Only paused tasks can be resumed',
      });
    }

    await taskManager.resumeTask(id);
    await syncTask.update({ status: 'running' });

    res.json({
      code: 0,
      data: syncTask,
      message: 'Task resumed successfully',
    });
  } catch (error: any) {
    logger.error('Resume task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const stopTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const syncTask = await SyncTask.findByPk(id);
    if (!syncTask) {
      return res.status(404).json({
        code: -1,
        message: 'Sync task not found',
      });
    }

    if (!['running', 'paused'].includes(syncTask.status)) {
      return res.status(400).json({
        code: -1,
        message: 'Task cannot be stopped',
      });
    }

    await taskManager.stopTask(id);
    await syncTask.update({ status: 'stopped' });

    const runningExecution = await TaskExecution.findOne({
      where: {
        taskId: id,
        status: 'running',
      },
      order: [['createdAt', 'DESC']],
    });

    if (runningExecution) {
      await runningExecution.update({
        status: 'completed',
        endTime: new Date(),
      });
    }

    res.json({
      code: 0,
      data: syncTask,
      message: 'Task stopped successfully',
    });
  } catch (error: any) {
    logger.error('Stop task error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getTaskExecutions = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = 1, pageSize = 20 } = req.query;

    const { count, rows } = await TaskExecution.findAndCountAll({
      where: { taskId: id },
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
    logger.error('Get task executions error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};
