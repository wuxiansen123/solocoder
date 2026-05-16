import { Router } from 'express';
import {
  createGroup,
  getGroup,
  updateGroup,
  dissolveGroup,
  addGroupMembers,
  removeGroupMember,
  updateMemberRole
} from '../controllers/groupController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.post('/', authenticateToken, createGroup);
router.get('/:id', authenticateToken, getGroup);
router.put('/:id', authenticateToken, updateGroup);
router.delete('/:id', authenticateToken, dissolveGroup);
router.post('/:id/members', authenticateToken, addGroupMembers);
router.delete('/:id/members/:member_id', authenticateToken, removeGroupMember);
router.put('/:id/members/:member_id/role', authenticateToken, updateMemberRole);

export default router;