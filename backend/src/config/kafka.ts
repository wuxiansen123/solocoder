import { Kafka, Producer, Consumer } from 'kafkajs';
import { config } from './index';

const kafka = new Kafka({
  clientId: config.kafka.clientId,
  brokers: config.kafka.brokers,
});

export const createProducer = async (): Promise<Producer> => {
  const producer = kafka.producer({
    allowAutoTopicCreation: true,
  });
  await producer.connect();
  console.log('[Kafka] 生产者连接成功');
  return producer;
};

export const createConsumer = async (groupId?: string): Promise<Consumer> => {
  const consumer = kafka.consumer({
    groupId: groupId || config.kafka.groupId,
    allowAutoTopicCreation: true,
  });
  await consumer.connect();
  console.log('[Kafka] 消费者连接成功');
  return consumer;
};

export default kafka;
