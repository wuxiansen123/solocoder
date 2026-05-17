import { Producer } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { createProducer } from '../config/kafka';
import { Logger } from '../utils/logger';

interface EventData {
  event_name: string;
  user_id?: string;
  anonymous_id?: string;
  properties?: Record<string, any>;
  device?: Record<string, any>;
  page?: Record<string, any>;
  client_ip?: string;
  event_time: string;
}

interface ValidatedEvent extends EventData {
  event_id: string;
  received_at: string;
}

class EventIngestService {
  private producer: Producer | null = null;
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;

    try {
      this.producer = await createProducer();
      this.initialized = true;
      Logger.info('[EventIngestService] 初始化完成');
    } catch (error) {
      Logger.error('[EventIngestService] 初始化失败', error);
      throw error;
    }
  }

  validateEvent(event: EventData): { valid: boolean; error?: string } {
    if (!event.event_name) {
      return { valid: false, error: '事件名称不能为空' };
    }

    if (!event.user_id && !event.anonymous_id) {
      return { valid: false, error: 'user_id 和 anonymous_id 不能同时为空' };
    }

    if (!event.event_time) {
      return { valid: false, error: '事件时间不能为空' };
    }

    const eventSize = Buffer.byteLength(JSON.stringify(event));
    if (eventSize > config.limits.maxEventSize) {
      return { valid: false, error: `事件大小超过限制 ${config.limits.maxEventSize} bytes` };
    }

    return { valid: true };
  }

  async ingestEvent(event: EventData, clientIp?: string): Promise<{ success: boolean; event_id: string; error?: string }> {
    await this.init();

    const validation = this.validateEvent(event);
    if (!validation.valid) {
      return { success: false, event_id: '', error: validation.error };
    }

    const eventId = uuidv4();
    const validatedEvent: ValidatedEvent = {
      ...event,
      event_id: eventId,
      client_ip: clientIp || event.client_ip,
      received_at: new Date().toISOString(),
    };

    try {
      await this.producer!.send({
        topic: config.kafka.topic,
        messages: [
          {
            key: eventId,
            value: JSON.stringify(validatedEvent),
          },
        ],
      });

      Logger.debug(`[EventIngestService] 事件已发送到Kafka: ${eventId}`);
      return { success: true, event_id: eventId };
    } catch (error) {
      Logger.error('[EventIngestService] 发送事件到Kafka失败', error);
      return { success: false, event_id: eventId, error: '发送事件失败' };
    }
  }

  async ingestEvents(events: EventData[], clientIp?: string): Promise<{
    success: boolean;
    processed: number;
    failed: number;
    errors: Array<{ index: number; error: string }>;
  }> {
    await this.init();

    if (events.length > config.limits.maxBatchSize) {
      return {
        success: false,
        processed: 0,
        failed: events.length,
        errors: [{ index: -1, error: `批量事件数量超过限制 ${config.limits.maxBatchSize}` }],
      };
    }

    const errors: Array<{ index: number; error: string }> = [];
    const validMessages: Array<{ key: string; value: string }> = [];

    events.forEach((event, index) => {
      const validation = this.validateEvent(event);
      if (!validation.valid) {
        errors.push({ index, error: validation.error || '验证失败' });
        return;
      }

      const eventId = uuidv4();
      const validatedEvent: ValidatedEvent = {
        ...event,
        event_id: eventId,
        client_ip: clientIp || event.client_ip,
        received_at: new Date().toISOString(),
      };

      validMessages.push({
        key: eventId,
        value: JSON.stringify(validatedEvent),
      });
    });

    if (validMessages.length === 0) {
      return {
        success: false,
        processed: 0,
        failed: events.length,
        errors,
      };
    }

    try {
      await this.producer!.send({
        topic: config.kafka.topic,
        messages: validMessages,
      });

      Logger.debug(`[EventIngestService] 批量事件已发送到Kafka: ${validMessages.length} 条`);
      return {
        success: true,
        processed: validMessages.length,
        failed: errors.length,
        errors,
      };
    } catch (error) {
      Logger.error('[EventIngestService] 批量发送事件到Kafka失败', error);
      return {
        success: false,
        processed: 0,
        failed: events.length,
        errors: [{ index: -1, error: '批量发送事件失败' }],
      };
    }
  }

  async shutdown(): Promise<void> {
    if (this.producer) {
      await this.producer.disconnect();
      this.initialized = false;
      Logger.info('[EventIngestService] 已关闭');
    }
  }
}

export const eventIngestService = new EventIngestService();
