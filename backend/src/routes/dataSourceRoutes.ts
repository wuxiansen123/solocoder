import express from 'express';
import {
  createDataSource,
  getDataSources,
  getDataSource,
  updateDataSource,
  deleteDataSource,
  testDataSource,
  triggerHealthCheck,
} from '../controllers/dataSourceController';

const router = express.Router();

router.post('/', createDataSource);
router.get('/', getDataSources);
router.get('/:id', getDataSource);
router.put('/:id', updateDataSource);
router.delete('/:id', deleteDataSource);
router.post('/:id/test', testDataSource);
router.post('/health-check', triggerHealthCheck);

export default router;
