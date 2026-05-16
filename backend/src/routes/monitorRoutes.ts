import express from 'express';
import {
  getDashboard,
  getTaskMetrics,
  getAlertRules,
  createAlertRule,
  updateAlertRule,
  deleteAlertRule,
  getAlertEvents,
  acknowledgeAlert,
  resolveAlert,
  getDeadLetterQueue,
  retryDeadLetter,
} from '../controllers/monitorController';

const router = express.Router();

router.get('/dashboard', getDashboard);
router.get('/tasks/:id/metrics', getTaskMetrics);

router.get('/alert-rules', getAlertRules);
router.post('/alert-rules', createAlertRule);
router.put('/alert-rules/:id', updateAlertRule);
router.delete('/alert-rules/:id', deleteAlertRule);

router.get('/alert-events', getAlertEvents);
router.put('/alert-events/:id/acknowledge', acknowledgeAlert);
router.put('/alert-events/:id/resolve', resolveAlert);

router.get('/dead-letter-queue', getDeadLetterQueue);
router.post('/dead-letter-queue/:id/retry', retryDeadLetter);

export default router;
