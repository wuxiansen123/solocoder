import express from 'express';
import { searchLogs, getStats, exportLogs, getLogContext, getTraceLogs } from '../controllers/log.controller';

const router = express.Router();

router.post('/search', searchLogs);
router.get('/stats', getStats);
router.post('/export', exportLogs);
router.post('/context', getLogContext);
router.get('/trace/:traceId', getTraceLogs);

export default router;
