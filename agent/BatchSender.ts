import { Kafka, Producer } from 'kafkajs';
import { LogMessage } from './types';

export class BatchSender {
  private kafka: Kafka;
  private producer: Producer;
  private batches: Map<string, LogMessage[]> = new Map();
  private batchSize: number;
  private batchTimeout: number;
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private isConnected: boolean = false;

  constructor(brokers: string[], clientId: string, batchSize: number = 1000, batchTimeout: number = 5000) {
    this.kafka = new Kafka({
      clientId,
      brokers
    });
    this.producer = this.kafka.producer();
    this.batchSize = batchSize;
    this.batchTimeout = batchTimeout;
  }

  public async connect() {
    await this.producer.connect();
    this.isConnected = true;
    console.log('Kafka producer connected');
  }

  public async disconnect() {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();

    for (const [topic, messages] of this.batches.entries()) {
      if (messages.length > 0) {
        await this.sendBatch(topic, messages);
      }
    }
    this.batches.clear();

    await this.producer.disconnect();
    this.isConnected = false;
    console.log('Kafka producer disconnected');
  }

  public send(logMessage: LogMessage, topic: string) {
    if (!this.isConnected) {
      console.warn('Kafka producer not connected, dropping message');
      return;
    }

    let batch = this.batches.get(topic);
    if (!batch) {
      batch = [];
      this.batches.set(topic, batch);
    }

    batch.push(logMessage);

    if (batch.length >= this.batchSize) {
      this.sendBatch(topic, batch);
      this.batches.set(topic, []);

      const timer = this.timers.get(topic);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(topic);
      }
    } else if (!this.timers.has(topic)) {
      const timer = setTimeout(() => {
        const currentBatch = this.batches.get(topic);
        if (currentBatch && currentBatch.length > 0) {
          this.sendBatch(topic, currentBatch);
          this.batches.set(topic, []);
        }
        this.timers.delete(topic);
      }, this.batchTimeout);

      this.timers.set(topic, timer);
    }
  }

  private async sendBatch(topic: string, messages: LogMessage[]) {
    try {
      await this.producer.send({
        topic,
        messages: messages.map(msg => ({
          value: JSON.stringify(msg)
        }))
      });
      console.log(`Sent ${messages.length} messages to topic ${topic}`);
    } catch (error) {
      console.error(`Error sending batch to topic ${topic}:`, error);
    }
  }
}
