import { Router } from 'express';
import {
  checkConsistency,
  getLatestConsistencyReport,
  getConsistencyReportHistory,
  createSlaPolicy,
  getSlaPolicies,
  updateSlaPolicy,
  deleteSlaPolicy,
  evaluateSlaPolicies,
  getSlaViolations,
  getSlaDailyStats,
  checkTargetHealth,
  getTargetHealthHistory,
} from '../controllers/dataQualityController';

const router = Router();

// 数据一致性检查
router.post('/consistency/:taskId', checkConsistency);
router.get('/consistency/:taskId/latest', getLatestConsistencyReport);
router.get('/consistency/:taskId/history', getConsistencyReportHistory);

// SLA 策略管理
router.post('/sla/policies', createSlaPolicy);
router.get('/sla/policies/:taskId', getSlaPolicies);
router.put('/sla/policies/:policyId', updateSlaPolicy);
router.delete('/sla/policies/:policyId', deleteSlaPolicy);
router.post('/sla/evaluate', evaluateSlaPolicies);
router.get('/sla/violations/:taskId', getSlaViolations);
router.get('/sla/stats/:taskId', getSlaDailyStats);

// 目标健康检查
router.get('/health/target/:taskId', checkTargetHealth);
router.get('/health/target/:taskId/history', getTargetHealthHistory);

export default router;
