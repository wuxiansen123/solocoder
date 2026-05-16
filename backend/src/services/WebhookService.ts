import axios from 'axios';
import WebhookLog from '../models/WebhookLog';
import ApiApp from '../models/ApiApp';
import Queue from 'bull';
import config from '../config';

const webhookQueue = new Queue('webhook', {
  redis: {
    host: config.redis.host,
    port: config.redis.port
  }
});

webhookQueue.process(async (job) => {
  const { webhookLogId } = job.data;
  const webhookLog = await WebhookLog.findByPk(webhookLogId);
  
  if (!webhookLog) return;

  try {
    const response = await axios.post(webhookLog.webhook_url, webhookLog.event_data, {
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Event': webhookLog.event_type,
        'X-Webhook-Timestamp': Date.now().toString()
      },
      timeout: 10000
    });

    webhookLog.status = 'success';
    webhookLog.response = JSON.stringify({ status: response.status, data: response.data });
    await webhookLog.save();
  } catch (error: any) {
    webhookLog.retry_count += 1;
    webhookLog.last_retry_at = new Date();

    if (webhookLog.retry_count >= 3) {
      webhookLog.status = 'failed';
      webhookLog.response = error.message;
    }

    await webhookLog.save();

    if (webhookLog.retry_count < 3) {
      const delay = Math.pow(2, webhookLog.retry_count) * 1000;
      await webhookQueue.add({ webhookLogId: webhookLog.id }, { delay });
    }
  }
});

export class WebhookService {
  static async triggerEvent(eventType: string, eventData: any) {
    const apiApps = await ApiApp.findAll({
      where: { status: 'enabled' },
      attributes: ['id', 'webhook_url', 'permissions']
    });

    for (const apiApp of apiApps) {
      if (!apiApp.webhook_url) continue;
      if (!apiApp.permissions.includes('webhook:*') && !apiApp.permissions.includes(`webhook:${eventType}`)) continue;

      const webhookLog = await WebhookLog.create({
        api_app_id: apiApp.id,
        event_type: eventType,
        event_data: eventData,
        webhook_url: apiApp.webhook_url,
        status: 'pending',
        retry_count: 0
      });

      await webhookQueue.add({ webhookLogId: webhookLog.id });
    }
  }

  static async triggerMessageCreated(message: any) {
    await this.triggerEvent('message.created', message);
  }

  static async triggerUserOnline(userId: number, online: boolean) {
    await this.triggerEvent('user.status', { user_id: userId, online });
  }

  static async triggerGroupCreated(group: any) {
    await this.triggerEvent('group.created', group);
  }
}

export default WebhookService;