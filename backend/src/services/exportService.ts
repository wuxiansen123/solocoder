import { createObjectCsvWriter } from 'csv-writer';
import * as ExcelJS from 'exceljs';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import { ExportTask } from '../models';
import { Logger } from '../utils/logger';
import sequelize from '../config/database';

interface ExportOptions {
  type: 'csv' | 'excel' | 'sql';
  query: any;
  filename: string;
}

interface ExportResult {
  success: boolean;
  filepath: string;
  filename: string;
  recordCount: number;
}

class ExportService {
  private EXPORT_DIR = path.join(process.cwd(), 'exports');
  private RETENTION_DAYS = 7;

  constructor() {
    this.ensureExportDir();
    this.setupCleanupJob();
  }

  private ensureExportDir(): void {
    if (!fs.existsSync(this.EXPORT_DIR)) {
      fs.mkdirSync(this.EXPORT_DIR, { recursive: true });
    }
  }

  private setupCleanupJob(): void {
    setInterval(() => {
      this.cleanupOldFiles();
    }, 24 * 60 * 60 * 1000);
  }

  private cleanupOldFiles(): void {
    try {
      const now = Date.now();
      const files = fs.readdirSync(this.EXPORT_DIR);

      for (const file of files) {
        const filepath = path.join(this.EXPORT_DIR, file);
        const stats = fs.statSync(filepath);
        const age = now - stats.mtimeMs;

        if (age > this.RETENTION_DAYS * 24 * 60 * 60 * 1000) {
          fs.unlinkSync(filepath);
          Logger.info('[ExportService] 清理过期文件', { file });
        }
      }
    } catch (error) {
      Logger.error('[ExportService] 清理文件失败', error);
    }
  }

  async exportToCsv(data: any[], filename: string): Promise<ExportResult> {
    const filepath = path.join(this.EXPORT_DIR, `${filename}.csv`);

    if (data.length === 0) {
      throw new Error('没有数据可供导出');
    }

    const headers = Object.keys(data[0]).map(key => ({
      id: key,
      title: key,
    }));

    const csvWriter = createObjectCsvWriter({
      path: filepath,
      header: headers,
    });

    await csvWriter.writeRecords(data);

    return {
      success: true,
      filepath,
      filename: `${filename}.csv`,
      recordCount: data.length,
    };
  }

  async exportToExcel(data: any[], filename: string): Promise<ExportResult> {
    const filepath = path.join(this.EXPORT_DIR, `${filename}.xlsx`);

    if (data.length === 0) {
      throw new Error('没有数据可供导出');
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Data');

    const headers = Object.keys(data[0]);
    worksheet.columns = headers.map(header => ({
      header,
      key: header,
      width: 15,
    }));

    worksheet.addRows(data);

    worksheet.getRow(1).font = { bold: true };

    await workbook.xlsx.writeFile(filepath);

    return {
      success: true,
      filepath,
      filename: `${filename}.xlsx`,
      recordCount: data.length,
    };
  }

  async executeSqlQuery(sql: string): Promise<any[]> {
    try {
      const trimmedSql = sql.trim().toLowerCase();

      if (!trimmedSql.startsWith('select')) {
        throw new Error('只允许SELECT查询');
      }

      const [results] = await sequelize.query(sql, {
        maxExecutionTimeHint: 30000,
      });

      return results as any[];
    } catch (error) {
      Logger.error('[ExportService] SQL查询执行失败', error);
      throw error;
    }
  }

  async export(options: ExportOptions): Promise<ExportResult> {
    try {
      const { type, query, filename } = options;

      let data: any[];

      if (type === 'sql') {
        data = await this.executeSqlQuery(query.sql);
      } else {
        data = query.data || [];
      }

      if (type === 'csv') {
        return await this.exportToCsv(data, filename);
      } else if (type === 'excel') {
        return await this.exportToExcel(data, filename);
      }

      throw new Error(`不支持的导出类型: ${type}`);
    } catch (error) {
      Logger.error('[ExportService] 导出失败', error);
      throw error;
    }
  }

  async sendEmailWithAttachment(
    toEmails: string[],
    subject: string,
    text: string,
    attachmentPath: string,
    attachmentName: string
  ): Promise<void> {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'localhost',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER || '',
          pass: process.env.SMTP_PASS || '',
        },
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'analytics@example.com',
        to: toEmails.join(', '),
        subject,
        text,
        attachments: [
          {
            filename: attachmentName,
            path: attachmentPath,
          },
        ],
      });

      Logger.info('[ExportService] 邮件发送成功', { recipients: toEmails });
    } catch (error) {
      Logger.error('[ExportService] 邮件发送失败', error);
      throw error;
    }
  }

  async createExportTask(data: any): Promise<ExportTask> {
    try {
      const task = await ExportTask.create(data);
      return task;
    } catch (error) {
      Logger.error('[ExportService] 创建导出任务失败', error);
      throw error;
    }
  }

  async getExportTasks(): Promise<ExportTask[]> {
    try {
      return await ExportTask.findAll({
        order: [['created_at', 'DESC']],
      });
    } catch (error) {
      Logger.error('[ExportService] 获取导出任务列表失败', error);
      throw error;
    }
  }

  async executeScheduledTasks(): Promise<void> {
    try {
      const now = new Date();

      const tasks = await ExportTask.findAll({
        where: { is_enabled: true },
      });

      for (const task of tasks) {
        if (this.shouldExecuteTask(task, now)) {
          Logger.info('[ExportService] 执行定时导出任务', { taskId: task.id, taskName: task.name });
          try {
            await this.executeTask(task);
            await task.update({ last_executed_at: now });
          } catch (error) {
            Logger.error(`[ExportService] 任务 ${task.id} 执行失败`, error);
          }
        }
      }
    } catch (error) {
      Logger.error('[ExportService] 执行定时任务失败', error);
    }
  }

  private shouldExecuteTask(task: ExportTask, now: Date): boolean {
    if (!task.cron_schedule) {
      return false;
    }

    const lastExecuted = task.last_executed_at;
    if (!lastExecuted) {
      return true;
    }

    const hoursSinceLast = (now.getTime() - lastExecuted.getTime()) / (1000 * 60 * 60);

    if (task.cron_schedule === '@hourly') {
      return hoursSinceLast >= 1;
    }
    if (task.cron_schedule === '@daily') {
      return hoursSinceLast >= 24;
    }
    if (task.cron_schedule === '@weekly') {
      return hoursSinceLast >= 168;
    }

    return hoursSinceLast >= 24;
  }

  private async executeTask(task: ExportTask): Promise<void> {
    const config = task.config as any;
    let data: any[] = [];

    if (config.sql) {
      data = await this.executeSqlQuery(config.sql);
    } else if (config.data) {
      data = config.data;
    }

    const filename = `${task.name}_${new Date().toISOString().slice(0, 10)}`;

    let result: ExportResult;
    if (task.type === 'excel') {
      result = await this.exportToExcel(data, filename);
    } else {
      result = await this.exportToCsv(data, filename);
    }

    if (task.emails && task.emails.length > 0) {
      await this.sendEmailWithAttachment(
        task.emails,
        `定时报表: ${task.name}`,
        `您好，这是您的定时报表 ${task.name}，生成时间: ${new Date().toLocaleString()}`,
        result.filepath,
        result.filename
      );
    }
  }

  getDownloadUrl(filename: string): string {
    return `/downloads/${filename}`;
  }

  getFileStream(filename: string): fs.ReadStream {
    const filepath = path.join(this.EXPORT_DIR, filename);
    if (!fs.existsSync(filepath)) {
      throw new Error('文件不存在');
    }
    return fs.createReadStream(filepath);
  }
}

export const exportService = new ExportService();
