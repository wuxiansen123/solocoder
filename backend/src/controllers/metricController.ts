import { Request, Response } from 'express';
import { metricService } from '../services/metricService';
import { DerivedMetric, AnomalyEvent } from '../models';
import { Logger } from '../utils/logger';

export const createMetric = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, displayName, description, formula, dependencies, unit, type, alertConfig } = req.body;

    if (!name || !formula) {
      res.status(400).json({ error: '缺少必要参数: name, formula' });
      return;
    }

    const metric = await DerivedMetric.create({
      name,
      display_name: displayName || name,
      description,
      formula,
      dependencies: dependencies || [],
      unit: unit || '',
      type: type || 'ratio',
      alert_config: alertConfig || {},
    });

    res.status(201).json({ success: true, data: metric });
  } catch (error) {
    Logger.error('创建指标失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getAllMetrics = async (req: Request, res: Response): Promise<void> => {
  try {
    const metrics = await metricService.getAllMetrics();
    res.json({ success: true, data: metrics });
  } catch (error) {
    Logger.error('获取指标列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getMetricById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const metric = await DerivedMetric.findByPk(id);

    if (!metric) {
      res.status(404).json({ error: '指标不存在' });
      return;
    }

    res.json({ success: true, data: metric });
  } catch (error) {
    Logger.error('获取指标详情失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const updateMetric = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, displayName, description, formula, dependencies, unit, type, alertConfig } = req.body;

    const metric = await DerivedMetric.findByPk(id);
    if (!metric) {
      res.status(404).json({ error: '指标不存在' });
      return;
    }

    await metric.update({
      name,
      display_name: displayName,
      description,
      formula,
      dependencies,
      unit,
      type,
      alert_config: alertConfig,
    });

    res.json({ success: true, data: metric });
  } catch (error) {
    Logger.error('更新指标失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const deleteMetric = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const metric = await DerivedMetric.findByPk(id);
    if (!metric) {
      res.status(404).json({ error: '指标不存在' });
      return;
    }

    await metric.destroy();

    res.json({ success: true, message: '指标已删除' });
  } catch (error) {
    Logger.error('删除指标失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const calculateMetric = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { startTime, endTime } = req.body;

    if (!startTime || !endTime) {
      res.status(400).json({ error: '缺少必要参数: startTime, endTime' });
      return;
    }

    const result = await metricService.calculateMetric(
      id,
      new Date(startTime),
      new Date(endTime)
    );

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('计算指标失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getMetricHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { startTime, endTime, granularity } = req.query;

    if (!startTime || !endTime) {
      res.status(400).json({ error: '缺少必要参数: startTime, endTime' });
      return;
    }

    const result = await metricService.getMetricHistory(
      id,
      new Date(startTime as string),
      new Date(endTime as string),
      granularity as string
    );

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('获取指标历史失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const runAlertCheck = async (req: Request, res: Response): Promise<void> => {
  try {
    await metricService.runAlertCheck();
    res.json({ success: true, message: '告警检查已执行' });
  } catch (error) {
    Logger.error('执行告警检查失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getAnomalyEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, limit = 50, offset = 0 } = req.query;

    const where: any = {};
    if (status) where.status = status;

    const { count, rows } = await AnomalyEvent.findAndCountAll({
      where,
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
      order: [['detected_at', 'DESC']],
    });

    res.json({
      success: true,
      data: rows,
      pagination: {
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        total: count,
      },
    });
  } catch (error) {
    Logger.error('获取异常事件列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const acknowledgeAnomaly = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const anomaly = await AnomalyEvent.findByPk(id);
    if (!anomaly) {
      res.status(404).json({ error: '异常事件不存在' });
      return;
    }

    await anomaly.update({ status: 'acknowledged' });

    res.json({ success: true, data: anomaly });
  } catch (error) {
    Logger.error('确认异常事件失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const resolveAnomaly = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { note } = req.body;

    const anomaly = await AnomalyEvent.findByPk(id);
    if (!anomaly) {
      res.status(404).json({ error: '异常事件不存在' });
      return;
    }

    await anomaly.update({
      status: 'resolved',
      note,
    });

    res.json({ success: true, data: anomaly });
  } catch (error) {
    Logger.error('解决异常事件失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  createMetric,
  getAllMetrics,
  getMetricById,
  updateMetric,
  deleteMetric,
  calculateMetric,
  getMetricHistory,
  runAlertCheck,
  getAnomalyEvents,
  acknowledgeAnomaly,
  resolveAnomaly,
};
