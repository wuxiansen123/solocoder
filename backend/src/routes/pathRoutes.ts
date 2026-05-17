import { Router } from 'express';
import {
  analyzePaths,
  getTopPaths,
} from '../controllers/pathController';

const router = Router();

router.post('/analyze', analyzePaths);
router.get('/top', getTopPaths);

export default router;
