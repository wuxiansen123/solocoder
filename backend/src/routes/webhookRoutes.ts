import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { WebhookConfig } from '../models/WebhookConfig';
import { WebhookLog } from '../models/WebhookLog';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router({ mergeParams: true });
const webhookRepository = AppDataSource.getRepository(WebhookConfig);
const logRepository = AppDataSource.getRepository(WebhookLog);

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const webhooks = await webhookRepository.find({
      where: { formId: req.params.formId },
      order: { createdAt: 'DESC' },
    });
    res.json(webhooks);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const webhook = webhookRepository.create({
      formId: req.params.formId,
      name: req.body.name,
      eventType: req.body.eventType,
      targetUrl: req.body.targetUrl,
      httpMethod: req.body.httpMethod || 'POST',
      headers: req.body.headers,
      signingKey: req.body.signingKey,
      retryConfig: req.body.retryConfig || { maxRetries: 3, retryIntervalSeconds: 60 },
      createdById: req.user!.id,
    });
    await webhookRepository.save(webhook);
    res.status(201).json(webhook);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:webhookId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const webhook = await webhookRepository.findOne({
      where: { id: req.params.webhookId, formId: req.params.formId },
    });
    if (!webhook) {
      return res.status(404).json({ message: 'Webhook not found' });
    }
    res.json(webhook);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/:webhookId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const webhook = await webhookRepository.findOne({
      where: { id: req.params.webhookId, formId: req.params.formId },
    });
    if (!webhook) {
      return res.status(404).json({ message: 'Webhook not found' });
    }

    webhook.name = req.body.name || webhook.name;
    webhook.eventType = req.body.eventType || webhook.eventType;
    webhook.targetUrl = req.body.targetUrl || webhook.targetUrl;
    webhook.httpMethod = req.body.httpMethod || webhook.httpMethod;
    webhook.headers = req.body.headers !== undefined ? req.body.headers : webhook.headers;
    webhook.signingKey = req.body.signingKey !== undefined ? req.body.signingKey : webhook.signingKey;
    webhook.retryConfig = req.body.retryConfig || webhook.retryConfig;
    webhook.isEnabled = req.body.isEnabled !== undefined ? req.body.isEnabled : webhook.isEnabled;

    await webhookRepository.save(webhook);
    res.json(webhook);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/:webhookId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await webhookRepository.delete({
      id: req.params.webhookId,
      formId: req.params.formId,
    });
    if (result.affected === 0) {
      return res.status(404).json({ message: 'Webhook not found' });
    }
    res.json({ message: 'Webhook deleted' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:webhookId/logs', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const logs = await logRepository.find({
      where: { webhookId: req.params.webhookId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    res.json(logs);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
