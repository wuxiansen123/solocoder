import { Router } from 'express';
import {
  getDashboards,
  getDashboard,
  createDashboard,
  updateDashboard,
  deleteDashboard,
  renderDashboard
} from '../controllers/dashboard.controller';

const router = Router();

router.get('/', getDashboards);
router.get('/:id', getDashboard);
router.post('/', createDashboard);
router.put('/:id', updateDashboard);
router.delete('/:id', deleteDashboard);
router.post('/:id/render', renderDashboard);

export default router;
