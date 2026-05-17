import { Router } from 'express';
import {
  getArchiveConfigs,
  getArchiveConfig,
  createArchiveConfig,
  updateArchiveConfig,
  deleteArchiveConfig,
  getArchiveRecords,
  restoreArchive,
  runArchiveNow
} from '../controllers/archive.controller';

const router = Router();

router.get('/configs', getArchiveConfigs);
router.get('/configs/:id', getArchiveConfig);
router.post('/configs', createArchiveConfig);
router.put('/configs/:id', updateArchiveConfig);
router.delete('/configs/:id', deleteArchiveConfig);

router.get('/records', getArchiveRecords);
router.post('/records/:id/restore', restoreArchive);
router.post('/configs/:id/run', runArchiveNow);

export default router;
