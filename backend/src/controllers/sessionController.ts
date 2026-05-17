import { Request, Response } from 'express';
import { sessionService } from '../services/sessionService';
import { Logger } from '../utils/logger';

export const querySessions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startTime, endTime, userId, minDuration, limit, offset } = req.query;

    if (!startTime || !endTime) {
      res.status(400).json({ error: '缺少必要参数: startTime, endTime' });
      return;
    }

    const result = await sessionService.querySessions({
      startTime: new Date(startTime as string),
      endTime: new Date(endTime as string),
      userId: userId as string | undefined,
      minDuration: minDuration ? parseInt(minDuration as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
      offset: offset ? parseInt(offset as string) : undefined,
    });

    res.json({ success: true, ...result });
  } catch (error) {
    Logger.error('查询会话失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getSessionTimeline = async (req: Request, res: Response): Promise<void> => {
  try {
    const { sessionId } = req.params;

    if (!sessionId) {
      res.status(400).json({ error: '缺少会话ID' });
      return;
    }

    const timeline = await sessionService.getSessionTimeline(sessionId);

    res.json({ success: true, data: timeline });
  } catch (error) {
    Logger.error('获取会话时间线失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getSessionStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startTime, endTime, userId } = req.query;

    if (!startTime || !endTime) {
      res.status(400).json({ error: '缺少必要参数: startTime, endTime' });
      return;
    }

    const stats = await sessionService.getSessionStats({
      startTime: new Date(startTime as string),
      endTime: new Date(endTime as string),
      userId: userId as string | undefined,
    });

    res.json({ success: true, data: stats });
  } catch (error) {
    Logger.error('获取会话统计失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getUserSessions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    const { limit } = req.query;

    if (!userId) {
      res.status(400).json({ error: '缺少用户ID' });
      return;
    }

    const sessions = await sessionService.getUserSessions(
      userId,
      limit ? parseInt(limit as string) : 20
    );

    res.json({ success: true, data: sessions });
  } catch (error) {
    Logger.error('获取用户会话列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  querySessions,
  getSessionTimeline,
  getSessionStats,
  getUserSessions,
};
