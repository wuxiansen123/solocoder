import { Router } from 'express';
import {
  getAnomalyModels,
  getAnomalyModel,
  createAnomalyModel,
  updateAnomalyModel,
  deleteAnomalyModel,
  getAnomalyEvents,
  detectAnomalies,
  runAnomalyDetection
} from '../controllers/anomaly.controller';

const router = Router();

router.get('/models', getAnomalyModels);
router.get('/models/:id', getAnomalyModel);
router.post('/models', createAnomalyModel);
router.put('/models/:id', updateAnomalyModel);
router.delete('/models/:id', deleteAnomalyModel);

router.get('/events', getAnomalyEvents);
router.post('/detect', detectAnomalies);
router.post('/run', runAnomalyDetection);

export default router;
