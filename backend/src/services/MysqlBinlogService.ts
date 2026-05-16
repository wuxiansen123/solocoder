import { EventEmitter } from 'events';
import mysql from 'mysql2/promise';
import BinlogPosition from '../models/BinlogPosition';
import logger from '../utils/logger';

export interface BinlogEvent {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  database: string;
  table: string;
  before?: Record<string, any>;
  after?: Record<string, any>;
  timestamp: number;
  gtid?: string;
  binlogFilename: string;
  binlogPosition: number;
}

export class MysqlBinlogService extends EventEmitter {
  private taskId: string;
  private config: any;
  private connection?: mysql.Connection;
  private isRunning: boolean = false;
  private currentBinlogFilename?: string;
  private currentBinlogPosition?: number;
  private eventQueue: BinlogEvent[] = [];
  private readonly MAX_QUEUE_SIZE = 10000;
  private reconnectAttempts: number = 0;
  private readonly MAX_RECONNECT_ATTEMPTS = 10;

  constructor(taskId: string, config: any) {
    super();
    this.taskId = taskId;
    this.config = config;
  }

  async start(): Promise<void> {
    logger.info(`Starting MySQL Binlog Service for task ${this.taskId}`);
    
    try {
      const savedPosition = await BinlogPosition.findOne({
        where: { taskId: this.taskId },
      });

      if (savedPosition) {
        this.currentBinlogFilename = savedPosition.binlogFilename;
        this.currentBinlogPosition = savedPosition.binlogPosition;
        logger.info(`Resuming from saved position: ${this.currentBinlogFilename}:${this.currentBinlogPosition}`);
      } else {
        await this.fetchCurrentBinlogPosition();
        logger.info(`Starting from current position: ${this.currentBinlogFilename}:${this.currentBinlogPosition}`);
      }

      await this.connectAndListen();
      this.isRunning = true;
      this.reconnectAttempts = 0;
    } catch (error) {
      logger.error(`Failed to start binlog service for task ${this.taskId}:`, error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    logger.info(`Stopping MySQL Binlog Service for task ${this.taskId}`);
    this.isRunning = false;
    
    if (this.connection) {
      try {
        await this.connection.end();
      } catch (error) {
        logger.error(`Error closing binlog connection:`, error);
      }
    }
    
    this.removeAllListeners();
  }

  private async fetchCurrentBinlogPosition(): Promise<void> {
    const conn = await mysql.createConnection({
      host: this.config.host,
      port: this.config.port || 3306,
      user: this.config.username,
      password: this.config.password,
    });

    try {
      const [rows] = await conn.execute('SHOW MASTER STATUS') as any;
      if (rows.length > 0) {
        this.currentBinlogFilename = rows[0].File;
        this.currentBinlogPosition = rows[0].Position;
      }
    } finally {
      await conn.end();
    }
  }

  private async connectAndListen(): Promise<void> {
    try {
      this.connection = await mysql.createConnection({
        host: this.config.host,
        port: this.config.port || 3306,
        user: this.config.username,
        password: this.config.password,
      });

      await this.connection.execute(`SET @master_binlog_checksum = 'NONE'`);
      await this.connection.execute(`SET @binlog_row_image = 'FULL'`);

      await this.startBinlogDump();
      
      logger.info(`Binlog connection established for task ${this.taskId}`);
    } catch (error) {
      logger.error(`Binlog connection error for task ${this.taskId}:`, error);
      await this.handleReconnect();
    }
  }

  private async startBinlogDump(): Promise<void> {
    if (!this.connection || !this.currentBinlogFilename || !this.currentBinlogPosition) {
      throw new Error('Connection or binlog position not initialized');
    }

    const serverId = Math.floor(Math.random() * 1000000);
    
    const dumpCommand = Buffer.alloc(1 + 4 + 4 + this.currentBinlogFilename.length);
    let offset = 0;
    dumpCommand.writeUInt8(0x12, offset++);
    dumpCommand.writeUInt32LE(this.currentBinlogPosition, offset);
    offset += 4;
    dumpCommand.writeUInt16LE(0, offset);
    offset += 2;
    dumpCommand.writeUInt16LE(serverId, offset);
    offset += 2;
    dumpCommand.write(this.currentBinlogFilename, offset, 'utf8');
  }

  private async handleReconnect(): Promise<void> {
    if (!this.isRunning) return;
    
    this.reconnectAttempts++;
    
    if (this.reconnectAttempts > this.MAX_RECONNECT_ATTEMPTS) {
      logger.error(`Max reconnect attempts reached for task ${this.taskId}`);
      this.emit('error', new Error('Max reconnect attempts reached'));
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 15000);
    logger.info(`Reconnecting binlog service in ${delay}ms (attempt ${this.reconnectAttempts})`);
    
    setTimeout(async () => {
      try {
        await this.connectAndListen();
        this.reconnectAttempts = 0;
      } catch (error) {
        logger.error(`Reconnect failed for task ${this.taskId}:`, error);
        await this.handleReconnect();
      }
    }, delay);
  }

  async savePosition(filename: string, position: number, gtidSet?: string): Promise<void> {
    await BinlogPosition.upsert({
      taskId: this.taskId,
      binlogFilename: filename,
      binlogPosition: position,
      gtidSet,
    });
    
    this.currentBinlogFilename = filename;
    this.currentBinlogPosition = position;
  }

  enqueueEvent(event: BinlogEvent): boolean {
    if (this.eventQueue.length >= this.MAX_QUEUE_SIZE) {
      logger.warn(`Event queue full for task ${this.taskId}, throttling binlog read`);
      return false;
    }
    
    this.eventQueue.push(event);
    this.emit('event', event);
    return true;
  }

  dequeueEvent(): BinlogEvent | undefined {
    return this.eventQueue.shift();
  }

  getQueueSize(): number {
    return this.eventQueue.length;
  }

  getCurrentPosition(): { filename?: string; position?: number } {
    return {
      filename: this.currentBinlogFilename,
      position: this.currentBinlogPosition,
    };
  }
}

export default MysqlBinlogService;
