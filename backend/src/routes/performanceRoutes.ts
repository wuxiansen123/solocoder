import { Router, Request, Response } from 'express';
import { performanceMonitor } from '../services/PerformanceMonitor';
import logger from '../utils/logger';

const router = Router();

router.get('/performance/summary', async (req: Request, res: Response) => {
  try {
    const { window = 60000 } = req.query as any;
    const metrics = performanceMonitor.getAllMetrics(Number(window));

    res.json({
      code: 0,
      data: {
        windowSeconds: window / 1000,
        metrics,
      },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Failed to get performance summary:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/performance/metric/:name', async (req: Request, res: Response) => {
  try {
    const { name } = req.params;
    const { window = 60000 } = req.query as any;
    const stats = performanceMonitor.getMetricStats(name, Number(window));

    res.json({
      code: 0,
      data: stats,
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Failed to get metric stats:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/performance/historical/:name', async (req: Request, res: Response) => {
  try {
    const { name } = req.params;
    const { startTime, endTime } = req.query as any;

    const start = startTime ? new Date(startTime) : new Date(Date.now() - 3600000);
    const end = endTime ? new Date(endTime) : new Date();

    const history = await performanceMonitor.getHistoricalMetrics(name, start, end);

    res.json({
      code: 0,
      data: {
        startTime: start,
        endTime: end,
        history,
      },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Failed to get historical metrics:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

router.get('/performance/report', async (req: Request, res: Response) => {
  try {
    const { startTime, endTime } = req.query as any;
    const start = startTime ? new Date(startTime) : undefined;
    const end = endTime ? new Date(endTime) : undefined;

    const report = await performanceMonitor.generateReport(start, end);

    res.json({
      code: 0,
      data: report,
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Failed to generate performance report:', error);
    res.status(500).json({ code: 500, message: error.message, data: null });
  }
});

export default router;