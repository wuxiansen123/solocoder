import { Router, Request, Response } from 'express';
import { authenticate, checkAppPermission } from '../middleware/auth';
import { WebhookConfig, WebhookLog } from '../models';
import crypto from 'crypto';

const router = Router();

router.get('/apps/:appId/webhooks', authenticate, checkAppPermission('viewer'), async (req: any, res: Response) => {
  try {
    const { appId } = req.params;

    const webhooks = await WebhookConfig.findAll({
      where: { app_id: appId },
      order: [['created_at', 'DESC']],
    });

    res.json({
      code: 0,
      message: 'Success',
      data: { webhooks },
    });
  } catch (error) {
    console.error('Get webhooks error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.post('/apps/:appId/webhooks', authenticate, checkAppPermission('owner'), async (req: any, res: Response) => {
  try {
    const { appId } = req.params;
    const { name, url, events = [] } = req.body;

    const secret = crypto.randomBytes(32).toString('hex');

    const webhook = await WebhookConfig.create({
      app_id: appId,
      name,
      url,
      secret,
      events,
      is_active: true,
    });

    res.status(201).json({
      code: 0,
      message: 'Webhook created successfully',
      data: { webhook },
    });
  } catch (error) {
    console.error('Create webhook error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.put('/webhooks/:webhookId', authenticate, checkAppPermission('owner'), async (req: any, res: Response) => {
  try {
    const { webhookId } = req.params;
    const { name, url, events, is_active } = req.body;

    const webhook = await WebhookConfig.findByPk(webhookId);
    if (!webhook) {
      return res.status(404).json({ code: 404, message: 'Webhook not found', data: null });
    }

    await webhook.update({ name, url, events, is_active });

    res.json({
      code: 0,
      message: 'Webhook updated successfully',
      data: { webhook },
    });
  } catch (error) {
    console.error('Update webhook error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.delete('/webhooks/:webhookId', authenticate, checkAppPermission('owner'), async (req: any, res: Response) => {
  try {
    const { webhookId } = req.params;

    const webhook = await WebhookConfig.findByPk(webhookId);
    if (!webhook) {
      return res.status(404).json({ code: 404, message: 'Webhook not found', data: null });
    }

    await webhook.destroy();

    res.json({
      code: 0,
      message: 'Webhook deleted successfully',
      data: null,
    });
  } catch (error) {
    console.error('Delete webhook error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

router.get('/webhooks/:webhookId/logs', authenticate, checkAppPermission('viewer'), async (req: any, res: Response) => {
  try {
    const { webhookId } = req.params;
    const { page = 1, pageSize = 20 } = req.query;
    const offset = (page - 1) * pageSize;

    const { count, rows } = await WebhookLog.findAndCountAll({
      where: { webhook_id: webhookId },
      order: [['sent_at', 'DESC']],
      limit: parseInt(pageSize),
      offset,
    });

    res.json({
      code: 0,
      message: 'Success',
      data: {
        logs: rows,
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total: count,
          totalPages: Math.ceil(count / pageSize),
        },
      },
    });
  } catch (error) {
    console.error('Get webhook logs error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

export default router;
