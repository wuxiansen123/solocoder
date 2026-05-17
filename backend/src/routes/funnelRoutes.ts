import { Router } from 'express';
import {
  analyzeFunnel,
  getPendingUsers,
} from '../controllers/funnelController';

const router = Router();

router.post('/:funnelId/analyze', analyzeFunnel);
router.get('/:funnelId/pending-users', getPendingUsers);

export default router;
