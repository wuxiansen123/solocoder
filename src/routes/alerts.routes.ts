import express from 'express';
import {
  getAlertRules,
  getAlertRule,
  createAlertRule,
  updateAlertRule,
  deleteAlertRule,
  getAlertEvents,
  updateAlertEventStatus
} from '../controllers/alert.controller';

const router = express.Router();

router.get('/rules', getAlertRules);
router.get('/rules/:id', getAlertRule);
router.post('/rules', createAlertRule);
router.put('/rules/:id', updateAlertRule);
router.delete('/rules/:id', deleteAlertRule);
router.get('/events', getAlertEvents);
router.put('/events/:id', updateAlertEventStatus);

export default router;
