import express from 'express';
import {
  createSyncTask,
  getSyncTasks,
  getSyncTask,
  updateSyncTask,
  deleteSyncTask,
  startTask,
  pauseTask,
  resumeTask,
  stopTask,
  getTaskExecutions,
} from '../controllers/syncTaskController';

const router = express.Router();

router.post('/', createSyncTask);
router.get('/', getSyncTasks);
router.get('/:id', getSyncTask);
router.put('/:id', updateSyncTask);
router.delete('/:id', deleteSyncTask);
router.post('/:id/start', startTask);
router.put('/:id/pause', pauseTask);
router.put('/:id/resume', resumeTask);
router.put('/:id/stop', stopTask);
router.get('/:id/executions', getTaskExecutions);

export default router;
