import { Router } from 'express';
import {
  upload,
  uploadFile,
  downloadFile,
  previewFile,
  deleteFile,
  getMyFiles
} from '../controllers/fileController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.post('/upload', authenticateToken, upload.single('file'), uploadFile);
router.get('/:id/download', downloadFile);
router.get('/:id/preview', previewFile);
router.delete('/:id', authenticateToken, deleteFile);
router.get('/', authenticateToken, getMyFiles);

export default router;