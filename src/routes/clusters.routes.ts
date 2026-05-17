import { Router } from 'express';
import {
  getClusters,
  getCluster,
  createCluster,
  updateCluster,
  deleteCluster,
  searchClusters,
  testClusterConnection
} from '../controllers/cluster.controller';

const router = Router();

router.get('/', getClusters);
router.get('/:id', getCluster);
router.post('/', createCluster);
router.put('/:id', updateCluster);
router.delete('/:id', deleteCluster);
router.post('/search', searchClusters);
router.post('/:id/test', testClusterConnection);

export default router;
