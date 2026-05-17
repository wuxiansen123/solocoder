import { Router } from 'express';
import {
  createExperiment,
  getAllExperiments,
  getExperimentById,
  updateExperiment,
  deleteExperiment,
  addExperimentGroup,
  importUsersToGroup,
  evaluateExperiment,
} from '../controllers/experimentController';

const router = Router();

router.post('/', createExperiment);
router.get('/', getAllExperiments);
router.get('/:id', getExperimentById);
router.put('/:id', updateExperiment);
router.delete('/:id', deleteExperiment);
router.post('/:id/groups', addExperimentGroup);
router.post('/:id/groups/:groupId/import', importUsersToGroup);
router.post('/:id/evaluate', evaluateExperiment);

export default router;
