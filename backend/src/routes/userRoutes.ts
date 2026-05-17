import { Router } from 'express';
import {
  identifyUser,
  updateUserProperties,
  getUsers,
  getUserById,
} from '../controllers/userController';

const router = Router();

router.post('/identify', identifyUser);
router.get('/', getUsers);
router.get('/:userId', getUserById);
router.patch('/:userId/properties', updateUserProperties);

export default router;
