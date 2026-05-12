const Sentry = require('@sentry/node');
const { ProfilingIntegration } = require('@sentry/profiling-node');
const config = require('../config');
const logger = require('../utils/logger');

class MonitoringService {
  constructor() {
    this.isInitialized = false;
    this.metrics = {
      requests: { total: 0, success: 0, error: 0, byMethod: {}, byRoute: {} },
      errors: { total: 0, byType: {} },
      performance: { avgResponseTime: 0, maxResponseTime: 0, totalRequestTime: 0 }
    };
  }

  init(app) {
    if (this.isInitialized) return;
    
    const sentryDsn = process.env.SENTRY_DSN || config.sentry?.dsn;
    
    if (!sentryDsn) {
      logger.warn('[Monitoring] Sentry DSN 未配置，跳过错监控初始化');
      this.isInitialized = true;
      return;
    }

    Sentry.init({
      dsn: sentryDsn,
      environment: process.env.SENTRY_ENVIRONMENT || config.sentry?.environment || config.app.env,
      integrations: [
        new Sentry.Integrations.Http({ tracing: true }),
        new Sentry.Integrations.Express({ app }),
        new ProfilingIntegration()
      ],
      tracesSampleRate: parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE) || config.sentry?.tracesSampleRate || 0.1,
      profilesSampleRate: parseFloat(process.env.SENTRY_PROFILES_SAMPLE_RATE) || config.sentry?.profilesSampleRate || 0.1,
      beforeSend(event) {
        if (process.env.NODE_ENV === 'development') {
          return null;
        }
        return event;
      }
    });

    this.isInitialized = true;
    logger.info('[Monitoring] Sentry 监控已初始化');
  }

  captureError(error, context = {}) {
    logger.error('[Monitoring] 捕获错误:', error.message);
    
    if (this.isInitialized && Sentry) {
      Sentry.withScope((scope) => {
        if (context.user) {
          scope.setUser(context.user);
        }
        if (context.tags) {
          Object.entries(context.tags).forEach(([key, value]) => {
            scope.setTag(key, value);
          });
        }
        if (context.extra) {
          Object.entries(context.extra).forEach(([key, value]) => {
            scope.setExtra(key, value);
          });
        }
        Sentry.captureException(error);
      });
    }

    this.metrics.errors.total++;
    const errorType = error.name || 'Unknown';
    this.metrics.errors.byType[errorType] = (this.metrics.errors.byType[errorType] || 0) + 1;
  }

  captureMessage(message, level = 'info', context = {}) {
    logger.log(level === 'warning' ? 'warn' : level, `[Monitoring] ${message}`);
    
    if (this.isInitialized && Sentry) {
      Sentry.withScope((scope) => {
        if (context.user) scope.setUser(context.user);
        if (context.tags) {
          Object.entries(context.tags).forEach(([key, value]) => {
            scope.setTag(key, value);
          });
        }
        Sentry.captureMessage(message, level);
      });
    }
  }

  setUser(user) {
    if (this.isInitialized && Sentry) {
      Sentry.setUser({
        id: user.id,
        username: user.name,
        role: user.role
      });
    }
  }

  startTransaction(name, op = 'http.server') {
    if (this.isInitialized && Sentry) {
      return Sentry.startTransaction({ name, op });
    }
    return null;
  }

  incrementRequest(method, route, success = true) {
    this.metrics.requests.total++;
    
    if (success) {
      this.metrics.requests.success++;
    } else {
      this.metrics.requests.error++;
    }

    if (!this.metrics.requests.byMethod[method]) {
      this.metrics.requests.byMethod[method] = { total: 0, success: 0, error: 0 };
    }
    this.metrics.requests.byMethod[method].total++;
    if (success) {
      this.metrics.requests.byMethod[method].success++;
    } else {
      this.metrics.requests.byMethod[method].error++;
    }

    if (!this.metrics.requests.byRoute[route]) {
      this.metrics.requests.byRoute[route] = { total: 0, success: 0, error: 0 };
    }
    this.metrics.requests.byRoute[route].total++;
    if (success) {
      this.metrics.requests.byRoute[route].success++;
    } else {
      this.metrics.requests.byRoute[route].error++;
    }
  }

  recordResponseTime(duration) {
    this.metrics.performance.totalRequestTime += duration;
    this.metrics.performance.maxResponseTime = Math.max(
      this.metrics.performance.maxResponseTime,
      duration
    );
    this.metrics.performance.avgResponseTime = 
      this.metrics.performance.totalRequestTime / this.metrics.requests.total;
  }

  getMetrics() {
    return {
      ...this.metrics,
      errorRate: this.metrics.requests.total > 0 
        ? ((this.metrics.requests.error / this.metrics.requests.total) * 100).toFixed(2) + '%'
        : '0%',
      successRate: this.metrics.requests.total > 0
        ? ((this.metrics.requests.success / this.metrics.requests.total) * 100).toFixed(2) + '%'
        : '0%'
    };
  }

  resetMetrics() {
    this.metrics = {
      requests: { total: 0, success: 0, error: 0, byMethod: {}, byRoute: {} },
      errors: { total: 0, byType: {} },
      performance: { avgResponseTime: 0, maxResponseTime: 0, totalRequestTime: 0 }
    };
  }

  addBreadcrumb(message, category = 'general', level = 'info') {
    if (this.isInitialized && Sentry) {
      Sentry.addBreadcrumb({
        message,
        category,
        level,
        timestamp: Date.now()
      });
    }
  }
}

module.exports = new MonitoringService();
