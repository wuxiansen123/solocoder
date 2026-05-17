import { Request, Response, NextFunction } from 'express';
import { Logger } from '../utils/logger';

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const statusCode = err.statusCode || 500;
  const message = err.message || '服务器内部错误';

  if (statusCode >= 500) {
    Logger.error(`服务器错误: ${message}`, {
      url: req.url,
      method: req.method,
      stack: err.stack,
    });
  } else {
    Logger.warn(`客户端错误: ${message}`, {
      url: req.url,
      method: req.method,
      statusCode,
    });
  }

  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  next(new AppError(`找不到 ${req.originalUrl} 这个路由`, 404));
};

export default { errorHandler, notFoundHandler, AppError };
