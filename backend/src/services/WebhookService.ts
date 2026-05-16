import axios from 'axios';
import crypto from 'crypto';
import { WebhookConfig, WebhookLog } from '../models';

class WebhookService {
  static generateSignature(payload: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  static async sendWebhook(webhookConfig: WebhookConfig, eventType: string, payload: any): Promise<WebhookLog> {
    const payloadString = JSON.stringify(payload);
    const signature = this.generateSignature(payloadString, webhookConfig.secret);

    let statusCode: number | null = null;
    let responseBody: string | null = null;
    let errorMessage: string | null = null;

    try {
      const response = await axios.post(webhookConfig.url, payload, {
        headers: {
          'Content-Type': 'application/json',
          'X-Config-Center-Event': eventType,
          'X-Config-Center-Signature': signature,
        },
        timeout: 10000,
      });

      statusCode = response.status;
      responseBody = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
    } catch (error: any) {
      errorMessage = error.message;
      if (error.response) {
        statusCode = error.response.status;
        responseBody = typeof error.response.data === 'string' ? error.response.data : JSON.stringify(error.response.data);
      }
    }

    const log = await WebhookLog.create({
      webhook_id: webhookConfig.id,
      event_type: eventType,
      payload,
      status_code: statusCode,
      response_body: responseBody,
      error_message: errorMessage,
    });

    return log;
  }

  static async notifyConfigChange(appId: string, envId: string, version: string, changedKeys: string[]): Promise<void> {
    const webhooks = await WebhookConfig.findAll({
      where: {
        app_id: appId,
        is_active: true,
      },
    });

    const payload = {
      event: 'config.change',
      app_id: appId,
      env_id: envId,
      version,
      changed_keys: changedKeys,
      timestamp: Date.now(),
    };

    for (const webhook of webhooks) {
      if (!webhook.events || webhook.events.length === 0 || webhook.events.includes('config.change')) {
        this.sendWebhook(webhook, 'config.change', payload).catch((err) => {
          console.error('Failed to send webhook:', err);
        });
      }
    }
  }
}

export default WebhookService;
