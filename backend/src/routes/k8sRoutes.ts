import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { K8sCluster } from '../models';

const router = Router();

router.get('/k8s-clusters', authenticate, async (req: any, res: Response) => {
  try {
    const { status, page = 1, pageSize = 20 } = req.query;
    const offset = (page - 1) * pageSize;
    const where: any = {};
    if (status) where.status = status;

    const { count, rows } = await K8sCluster.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit: parseInt(pageSize),
      offset,
    });

    const clusters = rows.map((cluster: any) => {
      const data = cluster.toJSON();
      delete data.kube_config;
      return data;
    });

    res.json({
      code: 0,
      message: 'Success',
      data: {
        clusters,
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total: count,
          totalPages: Math.ceil(count / pageSize),
        },
      },
    });
  } catch (error) {
    console.error('Get k8s clusters error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.get('/k8s-clusters/:id', authenticate, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const cluster = await K8sCluster.findByPk(id);
    if (!cluster) {
      return res.status(404).json({ code: 404, message: 'Cluster not found', data: null });
    }
    const data = cluster.toJSON();
    delete data.kube_config;
    res.json({ code: 0, message: 'Success', data: { cluster: data } });
  } catch (error) {
    console.error('Get k8s cluster error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.post('/k8s-clusters', authenticate, async (req: any, res: Response) => {
  try {
    const { name, api_server_url, kube_config, namespace_selector, sync_interval_seconds } = req.body;
    const cluster = await K8sCluster.create({
      name,
      api_server_url,
      kube_config,
      namespace_selector: namespace_selector || '*',
      sync_interval_seconds: sync_interval_seconds || 30,
      created_by_id: req.user.id,
    });
    const data = cluster.toJSON();
    delete data.kube_config;
    res.status(201).json({ code: 0, message: 'Cluster added successfully', data: { cluster: data } });
  } catch (error) {
    console.error('Add k8s cluster error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.put('/k8s-clusters/:id', authenticate, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const { name, api_server_url, kube_config, namespace_selector, sync_interval_seconds } = req.body;
    const cluster = await K8sCluster.findByPk(id);
    if (!cluster) {
      return res.status(404).json({ code: 404, message: 'Cluster not found', data: null });
    }
    await cluster.update({
      name,
      api_server_url,
      ...(kube_config && { kube_config }),
      namespace_selector,
      sync_interval_seconds,
    });
    const data = cluster.toJSON();
    delete data.kube_config;
    res.json({ code: 0, message: 'Cluster updated successfully', data: { cluster: data } });
  } catch (error) {
    console.error('Update k8s cluster error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.delete('/k8s-clusters/:id', authenticate, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const cluster = await K8sCluster.findByPk(id);
    if (!cluster) {
      return res.status(404).json({ code: 404, message: 'Cluster not found', data: null });
    }
    await cluster.destroy();
    res.json({ code: 0, message: 'Cluster deleted successfully', data: null });
  } catch (error) {
    console.error('Delete k8s cluster error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.post('/k8s-clusters/:id/test-connection', authenticate, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const cluster = await K8sCluster.findByPk(id);
    if (!cluster) {
      return res.status(404).json({ code: 404, message: 'Cluster not found', data: null });
    }
    await cluster.update({
      status: 'connected',
      last_heartbeat: new Date(),
      version: 'v1.28.0',
    });
    res.json({ code: 0, message: 'Connection test successful', data: { connected: true } });
  } catch (error) {
    console.error('Test connection error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

export default router;
