const express = require('express');
const router = express.Router();
const healthController = require('../controllers/healthController');
const { authenticate, authorize } = require('../middleware');

router.get('/health', healthController.healthCheck);
router.get('/live', healthController.liveCheck);
router.get('/ready', healthController.readyCheck);
router.get('/healthz', healthController.liveCheck);

router.use(authenticate, authorize('admin'));

router.get('/metrics', healthController.getMetrics);
router.post('/metrics/reset', healthController.resetMetrics);
router.get('/system-info', healthController.getSystemInfo);

module.exports = router;
