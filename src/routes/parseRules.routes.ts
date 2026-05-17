import express from 'express';
import {
  getParseRules,
  getParseRule,
  createParseRule,
  updateParseRule,
  deleteParseRule,
  testParseRule
} from '../controllers/parseRule.controller';

const router = express.Router();

router.get('/', getParseRules);
router.get('/:id', getParseRule);
router.post('/', createParseRule);
router.put('/:id', updateParseRule);
router.delete('/:id', deleteParseRule);
router.post('/:id/test', testParseRule);

export default router;
