import { Router } from 'express';
import {
  exportData,
  downloadFile,
  createExportTask,
  getExportTasks,
  runScheduledTasks,
  executeSqlQuery,
} from '../controllers/exportController';

const router = Router();

router.post('/', exportData);
router.get('/download/:filename', downloadFile);
router.post('/tasks', createExportTask);
router.get('/tasks', getExportTasks);
router.post('/tasks/run', runScheduledTasks);
router.post('/sql', executeSqlQuery);

export default router;
