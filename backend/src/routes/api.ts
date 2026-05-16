import { Router } from 'express';
import { apiAuthMiddleware } from '../middleware/apiAuth';
import { sendMessage, getMessageHistory, createGroup, searchUsers } from '../controllers/apiController';

const router = Router();

router.use(apiAuthMiddleware);

router.post('/messages/send', sendMessage);
router.get('/messages/history', getMessageHistory);
router.post('/groups/create', createGroup);
router.get('/users/search', searchUsers);

export default router;