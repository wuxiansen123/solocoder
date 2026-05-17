import { Kafka, EachMessagePayload } from 'kafkajs';
import { bulkInsertLogs } from './elasticsearch.service';
import webSocketService from './websocket.service';

class KafkaConsumerService {
  private kafka: Kafka;
  private consumer: any;
  private isRunning: boolean = false;

  constructor() {
    this.kafka = new Kafka({
      clientId: process.env.KAFKA_CLIENT_ID || 'log-platform-consumer',
      brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(',')
    });

    this.consumer = this.kafka.consumer({
      groupId: 'log-platform-group'
    });
  }

  public async start() {
    if (this.isRunning) return;

    try {
      await this.consumer.connect();
      console.log('Kafka consumer connected');

      await this.consumer.subscribe({
        topics: ['logs-application', 'logs-nginx', 'logs-system'],
        fromBeginning: false
      });

      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          await this.handleMessage(payload);
        }
      });

      this.isRunning = true;
      console.log('Kafka consumer started successfully');
    } catch (error) {
      console.error('Error starting Kafka consumer:', error);
      throw error;
    }
  }

  private async handleMessage(payload: EachMessagePayload) {
    try {
      const { topic, partition, message } = payload;
      
      if (!message.value) return;

      const logData = JSON.parse(message.value.toString());
      
      const enrichedLog = {
        ...logData,
        '@timestamp': logData.timestamp ? new Date(logData.timestamp).toISOString() : new Date().toISOString(),
        topic,
        partition,
        offset: message.offset
      };

      await bulkInsertLogs([enrichedLog]);

      webSocketService.publishLog(enrichedLog);

    } catch (error) {
      console.error('Error processing Kafka message:', error);
    }
  }

  public async stop() {
    if (!this.isRunning) return;

    try {
      await this.consumer.disconnect();
      this.isRunning = false;
      console.log('Kafka consumer stopped');
    } catch (error) {
      console.error('Error stopping Kafka consumer:', error);
    }
  }
}

export const kafkaConsumerService = new KafkaConsumerService();
export default kafkaConsumerService;
