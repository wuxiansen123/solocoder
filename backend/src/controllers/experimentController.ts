import { Request, Response } from 'express';
import { experimentService } from '../services/experimentService';
import { Logger } from '../utils/logger';

export const createExperiment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, description, start_time, end_time, status } = req.body;

    if (!name) {
      res.status(400).json({ error: '缺少必要参数: name' });
      return;
    }

    const experiment = await experimentService.createExperiment({
      name,
      description,
      start_time,
      end_time,
      status: status || 'draft',
    });

    res.status(201).json({ success: true, data: experiment });
  } catch (error) {
    Logger.error('创建实验失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getAllExperiments = async (req: Request, res: Response): Promise<void> => {
  try {
    const experiments = await experimentService.getAllExperiments();
    res.json({ success: true, data: experiments });
  } catch (error) {
    Logger.error('获取实验列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getExperimentById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const experiment = await experimentService.getExperimentById(id);

    if (!experiment) {
      res.status(404).json({ error: '实验不存在' });
      return;
    }

    res.json({ success: true, data: experiment });
  } catch (error) {
    Logger.error('获取实验详情失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const updateExperiment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, description, start_time, end_time, status } = req.body;

    const experiment = await experimentService.getExperimentById(id);
    if (!experiment) {
      res.status(404).json({ error: '实验不存在' });
      return;
    }

    await experiment.update({
      name,
      description,
      start_time,
      end_time,
      status,
    });

    res.json({ success: true, data: experiment });
  } catch (error) {
    Logger.error('更新实验失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const deleteExperiment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const experiment = await experimentService.getExperimentById(id);
    if (!experiment) {
      res.status(404).json({ error: '实验不存在' });
      return;
    }

    await experiment.destroy();

    res.json({ success: true, message: '实验已删除' });
  } catch (error) {
    Logger.error('删除实验失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const addExperimentGroup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, description, group_type } = req.body;

    if (!name) {
      res.status(400).json({ error: '缺少必要参数: name' });
      return;
    }

    const group = await experimentService.addGroup(id, {
      name,
      description,
      group_type: group_type || 'treatment',
    });

    res.status(201).json({ success: true, data: group });
  } catch (error) {
    Logger.error('添加实验分组失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const importUsersToGroup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, groupId } = req.params;
    const { userIds } = req.body;

    if (!userIds || !Array.isArray(userIds)) {
      res.status(400).json({ error: '缺少必要参数: userIds (数组)' });
      return;
    }

    await experimentService.importUsers(id, groupId, userIds);

    res.json({ success: true, message: `成功导入 ${userIds.length} 个用户` });
  } catch (error) {
    Logger.error('导入用户到分组失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const evaluateExperiment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { metricNames = [] } = req.body;

    const result = await experimentService.evaluateExperiment(id, metricNames);

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('评估实验失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  createExperiment,
  getAllExperiments,
  getExperimentById,
  updateExperiment,
  deleteExperiment,
  addExperimentGroup,
  importUsersToGroup,
  evaluateExperiment,
};
