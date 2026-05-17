import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { approvalService } from '../services/approvalService';

const router = Router({ mergeParams: true });

router.get('/flow', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const flow = await approvalService.getFlowByFormId(req.params.formId);
    res.json(flow);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/flow', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const flow = await approvalService.createFlow(req.params.formId, req.body, req.user!.id);
    res.status(201).json(flow);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/flow/:flowId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const flow = await approvalService.updateFlow(req.params.flowId, req.body);
    res.json(flow);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/start/:submissionId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const instance = await approvalService.startApproval(
      req.params.formId,
      req.params.submissionId,
      req.user!.id
    );
    res.json(instance);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/:instanceId/approve', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await approvalService.approve(
      req.params.instanceId,
      req.user!.id,
      req.body.comment
    );
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/:instanceId/reject', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await approvalService.reject(
      req.params.instanceId,
      req.user!.id,
      req.body.comment
    );
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/:instanceId/transfer', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await approvalService.transfer(
      req.params.instanceId,
      req.user!.id,
      req.body.targetUserId,
      req.body.comment
    );
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/instances', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const instances = await approvalService.getApprovalInstances(
      req.params.formId,
      req.query.userId as string,
      req.query.status as any
    );
    res.json(instances);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:instanceId/history', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const history = await approvalService.getApprovalHistory(req.params.instanceId);
    res.json(history);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/pending', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const pending = await approvalService.getPendingApprovals(req.user!.id);
    res.json(pending);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
