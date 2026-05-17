import { Request, Response } from 'express';
import funnelService from '../services/funnelService';

export const analyzeFunnel = async (req: Request, res: Response) => {
  try {
    const { funnelId } = req.params;
    const { startTime, endTime, latencyBufferMinutes } = req.body;

    if (!startTime || !endTime) {
      return res.status(400).json({ error: 'startTime and endTime are required' });
    }

    const result = await funnelService.analyzeFunnel(
      funnelId,
      new Date(startTime),
      new Date(endTime),
      latencyBufferMinutes
    );

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getPendingUsers = async (req: Request, res: Response) => {
  try {
    const { funnelId } = req.params;
    const { page = 1, pageSize = 100 } = req.query;

    const result = await funnelService.getPendingUsers(
      funnelId,
      Number(page),
      Number(pageSize)
    );

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
