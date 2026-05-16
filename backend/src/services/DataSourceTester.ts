import mysql from 'mysql2/promise';
import { Client as PgClient } from 'pg';
import { MongoClient } from 'mongodb';
import { Client as EsClient } from '@elastic/elasticsearch';
import { Kafka } from 'kafkajs';
import amqp from 'amqplib';
import axios from 'axios';
import logger from '../utils/logger';
import { DataSourceType } from '../models/DataSource';

export class DataSourceTester {
  static async test(type: DataSourceType, config: any): Promise<{ success: boolean; message: string }> {
    try {
      switch (type) {
        case 'mysql':
          return await this.testMySQL(config);
        case 'postgresql':
          return await this.testPostgreSQL(config);
        case 'mongodb':
          return await this.testMongoDB(config);
        case 'elasticsearch':
          return await this.testElasticsearch(config);
        case 'kafka':
          return await this.testKafka(config);
        case 'rabbitmq':
          return await this.testRabbitMQ(config);
        case 'http_api':
          return await this.testHttpApi(config);
        default:
          return { success: false, message: `Unsupported data source type: ${type}` };
      }
    } catch (error: any) {
      logger.error(`DataSource test failed for ${type}:`, error);
      return { success: false, message: error.message };
    }
  }

  private static async testMySQL(config: any): Promise<{ success: boolean; message: string }> {
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port || 3306,
      user: config.username,
      password: config.password,
      database: config.database,
      connectTimeout: 5000,
    });
    await connection.execute('SELECT 1');
    await connection.end();
    return { success: true, message: 'MySQL connection successful' };
  }

  private static async testPostgreSQL(config: any): Promise<{ success: boolean; message: string }> {
    const client = new PgClient({
      host: config.host,
      port: config.port || 5432,
      user: config.username,
      password: config.password,
      database: config.database,
      connectionTimeoutMillis: 5000,
    });
    await client.connect();
    await client.query('SELECT 1');
    await client.end();
    return { success: true, message: 'PostgreSQL connection successful' };
  }

  private static async testMongoDB(config: any): Promise<{ success: boolean; message: string }> {
    const uri = config.uri || `mongodb://${config.username}:${encodeURIComponent(config.password)}@${config.host}:${config.port || 27017}/${config.database}?authSource=admin`;
    const client = new MongoClient(uri, { connectTimeoutMS: 5000 });
    await client.connect();
    await client.db().command({ ping: 1 });
    await client.close();
    return { success: true, message: 'MongoDB connection successful' };
  }

  private static async testElasticsearch(config: any): Promise<{ success: boolean; message: string }> {
    const client = new EsClient({
      node: config.node || `http://${config.host}:${config.port || 9200}`,
      auth: config.username ? {
        username: config.username,
        password: config.password,
      } : undefined,
    });
    await client.ping();
    return { success: true, message: 'Elasticsearch connection successful' };
  }

  private static async testKafka(config: any): Promise<{ success: boolean; message: string }> {
    const kafka = new Kafka({
      brokers: config.brokers || [`${config.host}:${config.port || 9092}`],
      clientId: 'data-sync-tester',
    });
    const admin = kafka.admin();
    await admin.connect();
    await admin.listTopics();
    await admin.disconnect();
    return { success: true, message: 'Kafka connection successful' };
  }

  private static async testRabbitMQ(config: any): Promise<{ success: boolean; message: string }> {
    const url = config.url || `amqp://${config.username}:${encodeURIComponent(config.password)}@${config.host}:${config.port || 5672}`;
    const connection = await amqp.connect(url);
    await connection.close();
    return { success: true, message: 'RabbitMQ connection successful' };
  }

  private static async testHttpApi(config: any): Promise<{ success: boolean; message: string }> {
    await axios.get(config.url, {
      timeout: 5000,
      headers: config.headers || {},
    });
    return { success: true, message: 'HTTP API connection successful' };
  }
}
