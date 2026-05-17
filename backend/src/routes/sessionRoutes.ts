import { Router } from 'express';
import {
  querySessions,
  getSessionTimeline,
  getSessionStats,
  getUserSessions,
} from '../controllers/sessionController';

const router = Router();

router.post('/query', querySessions);
router.get('/stats', getSessionStats);
router.get('/:sessionId/timeline', getSessionTimeline);
router.get('/user/:userId', getUserSessions);

export default router;
