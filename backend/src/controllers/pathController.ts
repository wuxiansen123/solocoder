import { Request, Response } from 'express';
import { pathAnalysisService } from '../services/pathAnalysisService';
import { Logger } from '../utils/logger';

export const analyzePaths = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startEvent, startTime, endTime, maxDepth, userId, cohortId } = req.body;

    if (!startEvent || !startTime || !endTime) {
      res.status(400).json({ error: '缺少必要参数: startEvent, startTime, endTime' });
      return;
    }

    const result = await pathAnalysisService.analyzePaths({
      startEvent,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      maxDepth: maxDepth || 5,
      userId,
      cohortId,
    });

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('路径分析失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getTopPaths = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startEvent, startTime, endTime, maxDepth, limit, userId } = req.query;

    if (!startEvent || !startTime || !endTime) {
      res.status(400).json({ error: '缺少必要参数: startEvent, startTime, endTime' });
      return;
    }

    const result = await pathAnalysisService.getTopPaths(
      {
        startEvent: startEvent as string,
        startTime: new Date(startTime as string),
        endTime: new Date(endTime as string),
        maxDepth: maxDepth ? parseInt(maxDepth as string) : 5,
        userId: userId as string | undefined,
      },
      limit ? parseInt(limit as string) : 20
    );

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('获取顶级路径失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  analyzePaths,
  getTopPaths,
};
