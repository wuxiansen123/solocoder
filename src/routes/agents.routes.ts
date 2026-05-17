import express from 'express';
import {
  reportHeartbeat,
  getAgents,
  getCollectTasks,
  createCollectTask,
  updateCollectTask,
  deleteCollectTask
} from '../controllers/agent.controller';

const router = express.Router();

router.post('/heartbeat', reportHeartbeat);
router.get('/', getAgents);
router.get('/collect-tasks', getCollectTasks);
router.post('/collect-tasks', createCollectTask);
router.put('/collect-tasks/:id', updateCollectTask);
router.delete('/collect-tasks/:id', deleteCollectTask);

export default router;
