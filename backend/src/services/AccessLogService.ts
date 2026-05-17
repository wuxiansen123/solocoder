import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import AccessLog from '../models/AccessLog';

interface LogEntry {
  routeId?: string;
  requestPath: string;
  requestMethod: string;
  statusCode: number;
  clientIp: string;
  responseTimeMs: number;
  upstreamResponseTimeMs?: number;
  requestBodySizeBytes?: number;
  responseBodySizeBytes?: number;
  userAgent?: string;
  traceId: string;
  timestamp: Date;
}

export class AccessLogService {
  private logQueue: LogEntry[] = [];
  private batchSize = 100;
  private flushInterval = 5000;
  private isFlushing = false;

  constructor() {
    this.startFlushInterval();
  }

  private startFlushInterval(): void {
    setInterval(() => {
      this.flush();
    }, this.flushInterval);
  }

  private async flush(): Promise<void> {
    if (this.isFlushing || this.logQueue.length === 0) {
      return;
    }

    this.isFlushing = true;
    const logsToFlush = [...this.logQueue];
    this.logQueue = [];

    try {
      await AccessLog.bulkCreate(logsToFlush);
    } catch (error) {
      console.error('Failed to flush access logs:', error);
      this.logQueue.unshift(...logsToFlush);
    } finally {
      this.isFlushing = false;
    }
  }

  recordRequest(
    req: Request,
    res: Response,
    startTime: number,
    upstreamStartTime?: number,
    routeId?: string
  ): void {
    const responseTimeMs = Date.now() - startTime;
    const upstreamResponseTimeMs = upstreamStartTime ? Date.now() - upstreamStartTime : undefined;

    const logEntry: LogEntry = {
      routeId,
      requestPath: req.path,
      requestMethod: req.method,
      statusCode: res.statusCode,
      clientIp: this.getClientIp(req),
      responseTimeMs,
      upstreamResponseTimeMs,
      requestBodySizeBytes: req.headers['content-length'] ? parseInt(req.headers['content-length']) : undefined,
      responseBodySizeBytes: res.getHeader('content-length') ? parseInt(res.getHeader('content-length') as string) : undefined,
      userAgent: req.headers['user-agent'],
      traceId: (req as any).traceId || uuidv4(),
      timestamp: new Date()
    };

    this.logQueue.push(logEntry);

    if (this.logQueue.length >= this.batchSize) {
      this.flush();
    }
  }

  private getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'] as string;
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  async getLogs(filters: {
    routeId?: string;
    startDate?: Date;
    endDate?: Date;
    statusCode?: number;
    clientIp?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: any[]; total: number }> {
    const where: any = {};

    if (filters.routeId) where.routeId = filters.routeId;
    if (filters.statusCode) where.statusCode = filters.statusCode;
    if (filters.clientIp) where.clientIp = filters.clientIp;
    if (filters.startDate || filters.endDate) {
      where.timestamp = {};
      if (filters.startDate) where.timestamp.$gte = filters.startDate;
      if (filters.endDate) where.timestamp.$lte = filters.endDate;
    }

    const logs = await AccessLog.findAll({
      where,
      limit: filters.limit || 100,
      offset: filters.offset || 0,
      order: [['timestamp', 'DESC']]
    });

    const total = await AccessLog.count({ where });

    return { logs, total };
  }
}

export const accessLogService = new AccessLogService();
