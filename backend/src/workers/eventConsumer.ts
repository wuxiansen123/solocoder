import { Kafka, Producer, Consumer } from 'kafkajs';
import clickhouse from '../config/clickhouse';
import sequelize from '../config/database';
import { config } from '../config';
import { Logger } from '../utils/logger';
import { Event } from '../models';
import { v4 as uuidv4 } from 'uuid';

interface EventMessage {
  event_id: string;
  event_name: string;
  user_id?: string;
  anonymous_id?: string;
  properties?: Record<string, any>;
  device?: Record<string, any>;
  page?: Record<string, any>;
  client_ip?: string;
  event_time: string;
  received_at: string;
}

class EventConsumer {
  private kafka: Kafka;
  private consumer: Consumer | null = null;
  private batch: EventMessage[] = [];
  private batchSize: number;
  private flushInterval: number;
  private flushTimer: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  constructor() {
    this.kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
    });
    this.batchSize = config.limits.consumerBatchSize;
    this.flushInterval = 5000;
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      Logger.info('[EventConsumer] 消费者已经在运行');
      return;
    }

    try {
      this.consumer = this.kafka.consumer({
        groupId: config.kafka.groupId,
      });

      await this.consumer.connect();
      Logger.info('[EventConsumer] Kafka消费者连接成功');

      await this.consumer.subscribe({
        topic: config.kafka.topic,
        fromBeginning: false,
      });

      Logger.info(`[EventConsumer] 已订阅主题: ${config.kafka.topic}`);

      this.startFlushTimer();

      await this.consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          try {
            if (!message.value) return;

            const eventData: EventMessage = JSON.parse(message.value.toString());
            this.batch.push(eventData);

            if (this.batch.length >= this.batchSize) {
              await this.flushBatch();
            }
          } catch (error) {
            Logger.error('[EventConsumer] 处理消息失败', error);
          }
        },
      });

      this.isRunning = true;
      Logger.info('[EventConsumer] 消费者已启动');
    } catch (error) {
      Logger.error('[EventConsumer] 启动消费者失败', error);
      throw error;
    }
  }

  private startFlushTimer(): void {
    this.flushTimer = setInterval(async () => {
      if (this.batch.length > 0) {
        Logger.debug(`[EventConsumer] 定时刷新批次: ${this.batch.length}条`);
        await this.flushBatch();
      }
    }, this.flushInterval);
  }

  private async flushBatch(): Promise<void> {
    if (this.batch.length === 0) return;

    const batchToFlush = [...this.batch];
    this.batch = [];

    try {
      await Promise.all([
        this.flushToClickHouse(batchToFlush),
        this.flushToPostgres(batchToFlush),
      ]);

      Logger.info(`[EventConsumer] 批次刷新成功: ${batchToFlush.length}条`);
    } catch (error) {
      Logger.error('[EventConsumer] 批次刷新失败', error);
      this.batch.unshift(...batchToFlush);
    }
  }

  private async flushToClickHouse(events: EventMessage[]): Promise<void> {
    try {
      const rows = events.map((event) => ({
        event_id: event.event_id || uuidv4(),
        event_name: event.event_name,
        user_id: event.user_id || '',
        anonymous_id: event.anonymous_id || '',
        properties: JSON.stringify(event.properties || {}),
        device: JSON.stringify(event.device || {}),
        page: JSON.stringify(event.page || {}),
        client_ip: event.client_ip || '',
        event_time: event.event_time,
        created_at: event.received_at || new Date().toISOString(),
      }));

      await clickhouse.insert({
        table: 'user_events',
        values: rows,
        format: 'JSONEachRow',
      });
    } catch (error) {
      Logger.error('[EventConsumer] 写入ClickHouse失败', error);
      throw error;
    }
  }

  private async flushToPostgres(events: EventMessage[]): Promise<void> {
    try {
      const rows = events.map((event) => ({
        id: event.event_id || uuidv4(),
        event_name: event.event_name,
        user_id: event.user_id,
        anonymous_id: event.anonymous_id,
        properties: event.properties || {},
        device: event.device || {},
        page: event.page || {},
        client_ip: event.client_ip,
        event_time: new Date(event.event_time),
        created_at: new Date(event.received_at || new Date().toISOString()),
      }));

      await Event.bulkCreate(rows, {
        logging: false,
        validate: false,
      });
    } catch (error) {
      Logger.error('[EventConsumer] 写入Postgres失败', error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    Logger.info('[EventConsumer] 正在停止消费者...');

    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.batch.length > 0) {
      Logger.info(`[EventConsumer] 刷新剩余批次: ${this.batch.length}条`);
      await this.flushBatch();
    }

    if (this.consumer) {
      await this.consumer.disconnect();
    }

    this.isRunning = false;
    Logger.info('[EventConsumer] 消费者已停止');
  }
}

async function main(): Promise<void> {
  const consumer = new EventConsumer();

  process.on('SIGTERM', async () => {
    Logger.info('[EventConsumer] 收到SIGTERM信号，正在停止...');
    await consumer.stop();
    await sequelize.close();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    Logger.info('[EventConsumer] 收到SIGINT信号，正在停止...');
    await consumer.stop();
    await sequelize.close();
    process.exit(0);
  });

  try {
    await sequelize.authenticate();
    Logger.info('[EventConsumer] Postgres连接成功');

    await consumer.start();
  } catch (error) {
    Logger.error('[EventConsumer] 启动失败', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

export default EventConsumer;
