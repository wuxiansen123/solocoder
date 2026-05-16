import { Router } from 'express';
import {
  searchUsers,
  getUserById,
  getContacts,
  addContact,
  updateContact,
  deleteContact
} from '../controllers/userController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/search', authenticateToken, searchUsers);
router.get('/:id', authenticateToken, getUserById);

router.get('/contacts', authenticateToken, getContacts);
router.post('/contacts', authenticateToken, addContact);
router.put('/contacts/:id', authenticateToken, updateContact);
router.delete('/contacts/:id', authenticateToken, deleteContact);

export default router;