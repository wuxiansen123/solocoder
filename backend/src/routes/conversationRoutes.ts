import { Router } from 'express';
import {
  getConversations,
  getOrCreatePrivateConversation,
  updateConversationSettings,
  markAsRead,
  deleteConversation
} from '../controllers/conversationController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, getConversations);
router.post('/private', authenticateToken, getOrCreatePrivateConversation);
router.put('/:id/settings', authenticateToken, updateConversationSettings);
router.post('/:id/read', authenticateToken, markAsRead);
router.delete('/:id', authenticateToken, deleteConversation);

export default router;