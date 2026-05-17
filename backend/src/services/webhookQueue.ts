import Queue from 'bull';
import * as crypto from 'crypto';
import axios from 'axios';
import { AppDataSource } from '../config/database';
import { WebhookConfig, WebhookLog, WebhookEventType } from '../models/WebhookConfig';
import { logger } from '../utils/logger';

const webhookLogRepository = AppDataSource.getRepository(WebhookLog);

export const webhookQueue = new Queue('webhook-deliveries', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
  },
});

interface WebhookPayload {
  webhookId: string;
  eventType: WebhookEventType;
  formId: string;
  dataId?: string;
  data: any;
  timestamp: string;
}

function generateSignature(payload: string, signingKey: string): string {
  return crypto
    .createHmac('sha256', signingKey)
    .update(payload)
    .digest('hex');
}

webhookQueue.process(async (job) => {
  const payload: WebhookPayload = job.data;
  const webhookRepository = AppDataSource.getRepository(WebhookConfig);
  const webhook = await webhookRepository.findOne({ where: { id: payload.webhookId } });

  if (!webhook || !webhook.isEnabled) {
    logger.info(`Webhook ${payload.webhookId} not found or disabled, skipping`);
    return;
  }

  const payloadString = JSON.stringify(payload);
  const signature = webhook.signingKey
    ? generateSignature(payloadString, webhook.signingKey)
    : undefined;

  const log = webhookLogRepository.create({
    webhookId: payload.webhookId,
    eventType: payload.eventType,
    requestUrl: webhook.targetUrl,
    requestMethod: webhook.httpMethod,
    requestHeaders: webhook.headers,
    requestBody: payload,
    status: 'pending',
    retryCount: 0,
  });
  await webhookLogRepository.save(log);

  const headers = {
    'Content-Type': 'application/json',
    ...(webhook.headers || {}),
    ...(signature ? { 'X-Webhook-Signature': signature } : {}),
    'X-Webhook-Event': payload.eventType,
    'X-Webhook-Timestamp': payload.timestamp,
  };

  let lastError: Error | null = null;
  const maxRetries = webhook.retryConfig?.maxRetries || 3;
  const retryDelay = webhook.retryConfig?.retryIntervalSeconds || 60;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await axios({
        method: webhook.httpMethod.toLowerCase() as any,
        url: webhook.targetUrl,
        headers,
        data: payload,
        timeout: 30000,
      });

      log.responseStatus = response.status;
      log.responseBody = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      log.status = 'success';
      log.completedAt = new Date();
      await webhookLogRepository.save(log);

      logger.info(`Webhook ${payload.webhookId} delivered successfully on attempt ${attempt + 1}`);
      return;
    } catch (error: any) {
      lastError = error;
      log.retryCount = attempt + 1;
      log.status = attempt < maxRetries ? 'retrying' : 'failed';
      log.errorMessage = error.message;

      if (error.response) {
        log.responseStatus = error.response.status;
        log.responseBody = typeof error.response.data === 'string'
          ? error.response.data
          : JSON.stringify(error.response.data);
      }

      await webhookLogRepository.save(log);

      if (attempt < maxRetries) {
        logger.warn(`Webhook ${payload.webhookId} attempt ${attempt + 1} failed, retrying in ${retryDelay}s`);
        await new Promise(resolve => setTimeout(resolve, retryDelay * 1000));
      }
    }
  }

  logger.error(`Webhook ${payload.webhookId} failed after ${maxRetries + 1} attempts: ${lastError?.message}`);
});

export const triggerWebhook = async (
  formId: string,
  eventType: WebhookEventType,
  data: any,
  dataId?: string
) => {
  const webhookRepository = AppDataSource.getRepository(WebhookConfig);
  const webhooks = await webhookRepository.find({
    where: { formId, eventType, isEnabled: true },
  });

  const payloads: WebhookPayload[] = webhooks.map(webhook => ({
    webhookId: webhook.id,
    eventType,
    formId,
    dataId,
    data,
    timestamp: new Date().toISOString(),
  }));

  for (const payload of payloads) {
    await webhookQueue.add(payload);
  }

  logger.debug(`Triggered ${webhooks.length} webhooks for form ${formId}, event ${eventType}`);
};
