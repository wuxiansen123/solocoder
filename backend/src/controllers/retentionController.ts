import { Request, Response } from 'express';
import { analyticsEngine } from '../services/analyticsEngine';
import { Logger } from '../utils/logger';

export const analyzeRetention = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, periodType = 'daily', cohortId, startEvent, returnEvent } = req.body;

    if (!startDate || !endDate) {
      res.status(400).json({ error: '缺少必要参数: startDate, endDate' });
      return;
    }

    const validPeriodTypes = ['daily', 'weekly', 'monthly'];
    if (!validPeriodTypes.includes(periodType)) {
      res.status(400).json({ error: 'periodType 必须是 daily, weekly, monthly 之一' });
      return;
    }

    const result = await analyticsEngine.analyzeRetention({
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      periodType,
      cohortId,
      startEvent,
      returnEvent,
    });

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('留存分析失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  analyzeRetention,
};
