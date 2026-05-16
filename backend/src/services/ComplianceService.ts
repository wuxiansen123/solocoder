import AhoCorasick from 'ahocorasick';
import AuditLog from '../models/AuditLog';
import Message from '../models/Message';
import ExportTask from '../models/ExportTask';
import Queue from 'bull';
import config from '../config';
import { generateId } from '../utils/snowflake';

const exportQueue = new Queue('export_tasks', {
  redis: {
    host: config.redis.host,
    port: config.redis.port
  }
});

interface SensitiveWordMatch {
  word: string;
  start: number;
  end: number;
}

class ComplianceService {
  private sensitiveWords: string[] = [];
  private ahoCorasick: any = null;

  async initialize(): Promise<void> {
    const config = await this.getComplianceConfig();
    this.sensitiveWords = config.sensitive_words || [];
    this.updateAhoCorasick();
  }

  private updateAhoCorasick(): void {
    if (this.sensitiveWords.length > 0) {
      this.ahoCorasick = new AhoCorasick(this.sensitiveWords);
    } else {
      this.ahoCorasick = null;
    }
  }

  async getComplianceConfig(): Promise<any> {
    return {
      sensitive_words: [],
      whitelist_user_ids: [],
      message_retention_days: 180,
      audit_scope: 'all',
      enabled_features: {
        sensitive_word_filter: true,
        message_audit: true,
        data_export: true
      }
    };
  }

  async checkSensitiveWords(text: string): Promise<SensitiveWordMatch[]> {
    if (!this.ahoCorasick || !text) {
      return [];
    }

    const results = this.ahoCorasick.search(text);
    const matches: SensitiveWordMatch[] = [];

    for (const result of results) {
      const endIndex = result[0];
      for (const word of result[1]) {
        matches.push({
          word,
          start: endIndex - word.length + 1,
          end: endIndex
        });
      }
    }

    return matches;
  }

  async filterSensitiveWords(text: string): Promise<{ filtered: string; hasSensitive: boolean }> {
    const matches = await this.checkSensitiveWords(text);
    
    if (matches.length === 0) {
      return { filtered: text, hasSensitive: false };
    }

    let filtered = text;
    const sortedMatches = matches.sort((a, b) => b.start - a.start);
    
    for (const match of sortedMatches) {
      const replacement = '*'.repeat(match.word.length);
      filtered = filtered.substring(0, match.start) + replacement + filtered.substring(match.end + 1);
    }

    return { filtered, hasSensitive: true };
  }

  async logAudit(
    operatorId: string,
    operationType: string,
    targetType?: string,
    targetId?: string,
    details?: any,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    await AuditLog.create({
      id: generateId().toString(),
      operator_id: operatorId,
      operation_type: operationType,
      target_type: targetType,
      target_id: targetId,
      details,
      ip_address: ipAddress,
      user_agent: userAgent
    });
  }

  async getAuditLogs(
    operatorId?: string,
    operationType?: string,
    startDate?: Date,
    endDate?: Date,
    limit: number = 100,
    offset: number = 0
  ): Promise<{ rows: any[]; count: number }> {
    const where: any = {};
    
    if (operatorId) {
      where.operator_id = operatorId;
    }
    
    if (operationType) {
      where.operation_type = operationType;
    }
    
    if (startDate && endDate) {
      where.created_at = { $between: [startDate, endDate] };
    }

    const { rows, count } = await AuditLog.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit,
      offset
    });

    return { rows, count };
  }

  async createExportTask(
    userId: string,
    exportType: string,
    parameters: any,
    ipAddress?: string
  ): Promise<any> {
    const taskId = generateId().toString();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const task = await ExportTask.create({
      id: taskId,
      user_id: userId,
      export_type: exportType,
      parameters,
      status: 'pending',
      expires_at: expiresAt
    });

    await this.logAudit(
      userId,
      'export_created',
      'export_task',
      taskId,
      { export_type: exportType, parameters },
      ipAddress
    );

    await exportQueue.add({ taskId });

    return task;
  }

  async processExportTask(taskId: string): Promise<void> {
    const task = await ExportTask.findByPk(taskId);
    if (!task || task.status !== 'pending') return;

    await task.update({ status: 'processing' });

    try {
      const data = await this.exportData(task.export_type, task.parameters);
      
      const filePath = `/uploads/exports/${taskId}.json`;
      const fs = require('fs');
      const path = require('path');
      const dir = path.dirname(filePath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      const fileSize = fs.statSync(filePath).size;

      await task.update({
        status: 'completed',
        file_url: filePath,
        file_size: fileSize
      });

      await this.logAudit(
        task.user_id,
        'export_completed',
        'export_task',
        taskId,
        { export_type: task.export_type, file_size: fileSize }
      );
    } catch (error: any) {
      await task.update({
        status: 'failed',
        error_message: error.message
      });

      await this.logAudit(
        task.user_id,
        'export_failed',
        'export_task',
        taskId,
        { error: error.message }
      );
    }
  }

  private async exportData(exportType: string, parameters: any): Promise<any> {
    switch (exportType) {
      case 'messages':
        return await this.exportMessages(parameters);
      case 'audit_logs':
        return await this.exportAuditLogs(parameters);
      case 'user_data':
        return await this.exportUserData(parameters);
      default:
        throw new Error(`Unknown export type: ${exportType}`);
    }
  }

  private async exportMessages(parameters: any): Promise<any> {
    const { conversation_id, start_date, end_date, user_id } = parameters;
    
    const where: any = {};
    if (conversation_id) where.conversation_id = conversation_id;
    if (user_id) where.sender_id = user_id;
    if (start_date && end_date) {
      where.created_at = { $between: [new Date(start_date), new Date(end_date)] };
    }

    const messages = await Message.findAll({
      where,
      order: [['created_at', 'ASC']]
    });

    return {
      type: 'messages',
      exported_at: new Date().toISOString(),
      count: messages.length,
      data: messages
    };
  }

  private async exportAuditLogs(parameters: any): Promise<any> {
    const { start_date, end_date, operation_type } = parameters;
    
    const where: any = {};
    if (operation_type) where.operation_type = operation_type;
    if (start_date && end_date) {
      where.created_at = { $between: [new Date(start_date), new Date(end_date)] };
    }

    const logs = await AuditLog.findAll({
      where,
      order: [['created_at', 'ASC']]
    });

    return {
      type: 'audit_logs',
      exported_at: new Date().toISOString(),
      count: logs.length,
      data: logs
    };
  }

  private async exportUserData(parameters: any): Promise<any> {
    const { user_id } = parameters;
    
    const messages = await Message.findAll({
      where: { sender_id: user_id },
      order: [['created_at', 'ASC']]
    });

    return {
      type: 'user_data',
      user_id,
      exported_at: new Date().toISOString(),
      message_count: messages.length,
      messages
    };
  }

  async cleanupExpiredExports(): Promise<void> {
    const now = new Date();
    await ExportTask.destroy({
      where: {
        expires_at: { $lt: now }
      }
    });
  }
}

exportQueue.process(async (job) => {
  const { taskId } = job.data;
  const service = new ComplianceService();
  await service.processExportTask(taskId);
});

export default new ComplianceService();