import { Router } from 'express';
import {
  createCohort,
  calculateCohort,
  getCohort,
  getCohorts,
  getCohortMembers,
  getCalculationHistory,
  updateCohort,
  deleteCohort,
  recoverFailedCalculations,
} from '../controllers/cohortController';

const router = Router();

router.post('/', createCohort);
router.get('/', getCohorts);
router.get('/:cohortId', getCohort);
router.put('/:cohortId', updateCohort);
router.delete('/:cohortId', deleteCohort);
router.post('/:cohortId/calculate', calculateCohort);
router.get('/:cohortId/members', getCohortMembers);
router.get('/:cohortId/history', getCalculationHistory);
router.post('/recover', recoverFailedCalculations);

export default router;
