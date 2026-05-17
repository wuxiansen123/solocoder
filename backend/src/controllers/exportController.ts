import { Request, Response } from 'express';
import { exportService } from '../services/exportService';
import { Logger } from '../utils/logger';

export const exportData = async (req: Request, res: Response): Promise<void> => {
  try {
    const { type, data, filename, sql } = req.body;

    if (!type) {
      res.status(400).json({ error: '缺少必要参数: type' });
      return;
    }

    const result = await exportService.export({
      type: type as 'csv' | 'excel' | 'sql',
      query: type === 'sql' ? { sql } : { data },
      filename: filename || `export_${Date.now()}`,
    });

    res.json({
      success: true,
      data: {
        filename: result.filename,
        recordCount: result.recordCount,
        downloadUrl: exportService.getDownloadUrl(result.filename),
      },
    });
  } catch (error) {
    Logger.error('导出数据失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const downloadFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { filename } = req.params;

    const stream = exportService.getFileStream(filename);

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', filename.endsWith('.csv') ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    stream.pipe(res);
  } catch (error) {
    Logger.error('下载文件失败', error);
    res.status(404).json({ error: '文件不存在' });
  }
};

export const createExportTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, type, config, cron_schedule, emails, is_enabled } = req.body;

    if (!name) {
      res.status(400).json({ error: '缺少必要参数: name' });
      return;
    }

    const task = await exportService.createExportTask({
      name,
      type: type || 'csv',
      config: config || {},
      cron_schedule,
      emails: emails || [],
      is_enabled: is_enabled || false,
    });

    res.status(201).json({ success: true, data: task });
  } catch (error) {
    Logger.error('创建导出任务失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getExportTasks = async (req: Request, res: Response): Promise<void> => {
  try {
    const tasks = await exportService.getExportTasks();
    res.json({ success: true, data: tasks });
  } catch (error) {
    Logger.error('获取导出任务列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const runScheduledTasks = async (req: Request, res: Response): Promise<void> => {
  try {
    await exportService.executeScheduledTasks();
    res.json({ success: true, message: '定时任务已执行' });
  } catch (error) {
    Logger.error('执行定时任务失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const executeSqlQuery = async (req: Request, res: Response): Promise<void> => {
  try {
    const { sql } = req.body;

    if (!sql) {
      res.status(400).json({ error: '缺少必要参数: sql' });
      return;
    }

    const result = await exportService.executeSqlQuery(sql);

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('执行SQL查询失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  exportData,
  downloadFile,
  createExportTask,
  getExportTasks,
  runScheduledTasks,
  executeSqlQuery,
};
