import { Router } from 'express';
import { analyzeRetention } from '../controllers/retentionController';

const router = Router();

router.post('/analyze', analyzeRetention);

export default router;
