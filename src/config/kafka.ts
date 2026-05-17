import { Kafka } from 'kafkajs';

const kafka = new Kafka({
  clientId: process.env.KAFKA_CLIENT_ID || 'log-platform',
  brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(',')
});

export const producer = kafka.producer();
export const consumer = kafka.consumer({ groupId: 'log-platform-consumer' });

export const connectKafka = async () => {
  await producer.connect();
  await consumer.connect();
};

export const disconnectKafka = async () => {
  await producer.disconnect();
  await consumer.disconnect();
};

export default kafka;
