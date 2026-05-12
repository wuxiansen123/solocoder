const logger = require('../utils/logger');
const monitoringService = require('../services/monitoringService');

const requestLogger = (req, res, next) => {
  const start = Date.now();
  const { method, originalUrl, ip } = req;

  logger.info(`[Request] ${method} ${originalUrl} - IP: ${ip}`);

  const originalEnd = res.end;
  res.end = function(...args) {
    const duration = Date.now() - start;
    const { statusCode } = res;
    
    const logLevel = statusCode >= 500 ? 'error' : (statusCode >= 400 ? 'warn' : 'info');
    
    logger.log(logLevel, 
      `[Response] ${method} ${originalUrl} - ${statusCode} - ${duration}ms`
    );

    const success = statusCode < 400;
    monitoringService.incrementRequest(method, originalUrl, success);
    monitoringService.recordResponseTime(duration);

    if (req.user) {
      monitoringService.setUser(req.user);
    }

    if (statusCode >= 500) {
      monitoringService.addBreadcrumb(
        `Request failed: ${method} ${originalUrl}`,
        'request',
        'error'
      );
    }

    return originalEnd.apply(res, args);
  };

  next();
};

const performanceMonitor = (req, res, next) => {
  res.locals.startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - res.locals.startTime;
    
    if (duration > 500) {
      logger.warn(`[Performance] 慢请求: ${req.method} ${req.originalUrl} - ${duration}ms`);
    }
  });

  next();
};

module.exports = {
  requestLogger,
  performanceMonitor
};
