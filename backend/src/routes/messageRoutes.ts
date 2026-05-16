import { Router } from 'express';
import {
  getMessages,
  sendMessage,
  updateMessage,
  deleteMessage,
  searchMessages
} from '../controllers/messageController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, getMessages);
router.post('/', authenticateToken, sendMessage);
router.put('/:id', authenticateToken, updateMessage);
router.delete('/:id', authenticateToken, deleteMessage);
router.get('/search', authenticateToken, searchMessages);

export default router;