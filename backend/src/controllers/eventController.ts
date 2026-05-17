import { Request, Response } from 'express';
import { eventIngestService } from '../services/eventIngestService';
import { analyticsEngine } from '../services/analyticsEngine';
import { Event, EventDefinition } from '../models';
import { Logger } from '../utils/logger';
import sequelize from '../config/database';

export const ingestEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress;
    const result = await eventIngestService.ingestEvent(req.body, clientIp);

    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.status(202).json({ success: true, event_id: result.event_id });
  } catch (error) {
    Logger.error('事件采集失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const ingestEventsBatch = async (req: Request, res: Response): Promise<void> => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress;
    const events = req.body;

    if (!Array.isArray(events)) {
      res.status(400).json({ error: '请求体必须是数组' });
      return;
    }

    const result = await eventIngestService.ingestEvents(events, clientIp);

    if (!result.success && result.processed === 0) {
      res.status(400).json(result);
      return;
    }

    res.status(202).json(result);
  } catch (error) {
    Logger.error('批量事件采集失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const analyzeEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      eventName,
      startTime,
      endTime,
      groupBy,
      filters,
      aggregate = 'count',
      aggregateField,
    } = req.body;

    if (!eventName || !startTime || !endTime) {
      res.status(400).json({ error: '缺少必要参数: eventName, startTime, endTime' });
      return;
    }

    const result = await analyticsEngine.queryEvents({
      eventName,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      groupBy,
      filters,
      aggregate,
      aggregateField,
    });

    res.json({ success: true, data: result });
  } catch (error) {
    Logger.error('事件分析失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = 1, limit = 20, user_id, anonymous_id, event_name } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const where: any = {};
    if (user_id) where.user_id = user_id;
    if (anonymous_id) where.anonymous_id = anonymous_id;
    if (event_name) where.event_name = event_name;

    const { count, rows } = await Event.findAndCountAll({
      where,
      limit: Number(limit),
      offset,
      order: [['event_time', 'DESC']],
    });

    res.json({
      success: true,
      data: rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: count,
        pages: Math.ceil(count / Number(limit)),
      },
    });
  } catch (error) {
    Logger.error('获取事件列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const createEventDefinition = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, display_name, description, properties_schema } = req.body;

    if (!name || !display_name) {
      res.status(400).json({ error: '缺少必要参数: name, display_name' });
      return;
    }

    const eventDefinition = await EventDefinition.create({
      name,
      display_name,
      description,
      properties_schema: properties_schema || {},
    });

    res.status(201).json({ success: true, data: eventDefinition });
  } catch (error) {
    Logger.error('创建事件定义失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getEventDefinitions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await EventDefinition.findAndCountAll({
      limit: Number(limit),
      offset,
      order: [['created_at', 'DESC']],
    });

    res.json({
      success: true,
      data: rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: count,
        pages: Math.ceil(count / Number(limit)),
      },
    });
  } catch (error) {
    Logger.error('获取事件定义列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  ingestEvent,
  ingestEventsBatch,
  analyzeEvents,
  getEvents,
  createEventDefinition,
  getEventDefinitions,
};
