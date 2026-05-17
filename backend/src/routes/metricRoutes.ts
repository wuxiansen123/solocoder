import { Router } from 'express';
import {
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
} from '../controllers/metricController';

const router = Router();

router.post('/', createMetric);
router.get('/', getAllMetrics);
router.get('/:id', getMetricById);
router.put('/:id', updateMetric);
router.delete('/:id', deleteMetric);
router.post('/:id/calculate', calculateMetric);
router.get('/:id/history', getMetricHistory);
router.post('/alerts/check', runAlertCheck);
router.get('/alerts/anomalies', getAnomalyEvents);
router.put('/alerts/anomalies/:id/acknowledge', acknowledgeAnomaly);
router.put('/alerts/anomalies/:id/resolve', resolveAnomaly);

export default router;
