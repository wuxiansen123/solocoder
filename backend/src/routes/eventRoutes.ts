import { Router } from 'express';
import {
  ingestEvent,
  ingestEventsBatch,
  analyzeEvents,
  getEvents,
  createEventDefinition,
  getEventDefinitions,
} from '../controllers/eventController';
import { eventIngestLimiter } from '../middleware';

const router = Router();

router.post('/track', eventIngestLimiter, ingestEvent);
router.post('/batch', eventIngestLimiter, ingestEventsBatch);
router.post('/analyze', analyzeEvents);
router.get('/', getEvents);

router.post('/definitions', createEventDefinition);
router.get('/definitions', getEventDefinitions);

export default router;
