import { Router } from 'express';
import { register, login, getCurrentUser } from '../controllers/authController';
import { authenticateToken, authLimiter } from '../middleware';

const router = Router();

router.post('/register', register);
router.post('/login', authLimiter, login);
router.get('/me', authenticateToken, getCurrentUser);

export default router;
