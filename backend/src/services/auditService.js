const logger = require('../utils/logger');
const AuditLog = require('../models/AuditLog');

class AuditService {
  constructor() {
    this.sensitiveActions = new Set([
      'password_change',
      'permission_change',
      'config_change',
      'sensitive_data_access',
      'export',
      'delete'
    ]);
  }

  getSeverity(action) {
    const highRiskActions = new Set([
      'permission_change',
      'config_change',
      'sensitive_data_access',
      'delete'
    ]);
    const mediumRiskActions = new Set([
      'export',
      'password_change',
      'update'
    ]);

    if (highRiskActions.has(action)) return 'high';
    if (mediumRiskActions.has(action)) return 'medium';
    return 'low';
  }

  async log(options) {
    const {
      action,
      resource,
      resourceId = null,
      description = null,
      userId = null,
      req = null,
      oldValue = null,
      newValue = null,
      success = true,
      errorMessage = null
    } = options;

    const severity = this.getSeverity(action);

    let ipAddress = null;
    let userAgent = null;
    let requestMethod = null;
    let requestUrl = null;

    if (req) {
      ipAddress = req.ip || 
                  req.connection?.remoteAddress || 
                  req.socket?.remoteAddress ||
                  req.headers['x-forwarded-for']?.split(',')[0]?.trim();
      userAgent = req.headers['user-agent'];
      requestMethod = req.method;
      requestUrl = req.originalUrl || req.url;
    }

    try {
      const auditLog = await AuditLog.create({
        action,
        resource,
        resourceId,
        description,
        userId,
        ipAddress,
        userAgent,
        requestMethod,
        requestUrl,
        oldValue: oldValue ? JSON.stringify(oldValue) : null,
        newValue: newValue ? JSON.stringify(newValue) : null,
        success,
        errorMessage,
        severity
      });

      if (this.sensitiveActions.has(action) || severity === 'high' || severity === 'critical') {
        logger.warn(`[Audit] 敏感操作记录: ${action} - ${resource} - ${description || ''}`);
      }

      return auditLog;
    } catch (error) {
      logger.error('[Audit] 写入审计日志失败:', error);
      return null;
    }
  }

  logLogin(userId, req, success = true) {
    return this.log({
      action: 'login',
      resource: 'auth',
      description: success ? '用户登录成功' : '用户登录失败',
      userId,
      req,
      success
    });
  }

  logLogout(userId, req) {
    return this.log({
      action: 'logout',
      resource: 'auth',
      description: '用户登出',
      userId,
      req
    });
  }

  logPasswordChange(userId, req, success = true) {
    return this.log({
      action: 'password_change',
      resource: 'user',
      resourceId: String(userId),
      description: success ? '密码修改成功' : '密码修改失败',
      userId,
      req,
      success
    });
  }

  logCreate(resource, resourceId, userId, req, newValue = null) {
    return this.log({
      action: 'create',
      resource,
      resourceId: String(resourceId),
      description: `创建${resource}`,
      userId,
      req,
      newValue
    });
  }

  logRead(resource, resourceId, userId, req) {
    return this.log({
      action: 'read',
      resource,
      resourceId: String(resourceId),
      description: `查看${resource}`,
      userId,
      req
    });
  }

  logUpdate(resource, resourceId, userId, req, oldValue = null, newValue = null) {
    return this.log({
      action: 'update',
      resource,
      resourceId: String(resourceId),
      description: `更新${resource}`,
      userId,
      req,
      oldValue,
      newValue
    });
  }

  logDelete(resource, resourceId, userId, req, oldValue = null) {
    return this.log({
      action: 'delete',
      resource,
      resourceId: String(resourceId),
      description: `删除${resource}`,
      userId,
      req,
      oldValue
    });
  }

  logExport(resource, userId, req, filters = null) {
    return this.log({
      action: 'export',
      resource,
      description: `导出${resource}数据`,
      userId,
      req,
      newValue: filters
    });
  }

  logPermissionChange(userId, req, oldPermissions, newPermissions) {
    return this.log({
      action: 'permission_change',
      resource: 'user',
      resourceId: String(userId),
      description: '修改用户权限',
      userId: req.user?.id,
      req,
      oldValue: oldPermissions,
      newValue: newPermissions
    });
  }

  logSensitiveDataAccess(resource, resourceId, userId, req) {
    return this.log({
      action: 'sensitive_data_access',
      resource,
      resourceId: String(resourceId),
      description: `访问敏感数据: ${resource}`,
      userId,
      req
    });
  }

  logConfigChange(userId, req, oldConfig, newConfig) {
    return this.log({
      action: 'config_change',
      resource: 'system',
      description: '修改系统配置',
      userId,
      req,
      oldValue: oldConfig,
      newValue: newConfig
    });
  }

  logError(userId, req, error) {
    return this.log({
      action: 'error',
      resource: 'system',
      description: error.message,
      userId,
      req,
      success: false,
      errorMessage: error.stack
    });
  }

  async getLogs(options = {}) {
    const {
      userId,
      action,
      resource,
      resourceId,
      ipAddress,
      success,
      severity,
      startDate,
      endDate,
      page = 1,
      pageSize = 50
    } = options;

    const where = {};

    if (userId) where.userId = userId;
    if (action) where.action = action;
    if (resource) where.resource = resource;
    if (resourceId) where.resourceId = resourceId;
    if (ipAddress) where.ipAddress = ipAddress;
    if (success !== undefined) where.success = success;
    if (severity) where.severity = severity;

    const { Op } = require('sequelize');
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt[Op.gte] = new Date(startDate);
      if (endDate) where.createdAt[Op.lte] = new Date(endDate);
    }

    const offset = (page - 1) * pageSize;

    const { count, rows } = await AuditLog.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      offset,
      limit: pageSize,
      include: [{
        model: require('../models/User'),
        as: 'user',
        attributes: ['id', 'name', 'phone', 'role']
      }]
    });

    return {
      logs: rows,
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages: Math.ceil(count / pageSize)
      }
    };
  }

  async getStats(startDate, endDate) {
    const { Op } = require('sequelize');
    
    const where = {
      createdAt: {
        [Op.gte]: new Date(startDate),
        [Op.lte]: new Date(endDate)
      }
    };

    const actionStats = await AuditLog.findAll({
      attributes: [
        'action',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      where,
      group: ['action']
    });

    const severityStats = await AuditLog.findAll({
      attributes: [
        'severity',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      where,
      group: ['severity']
    });

    const successStats = await AuditLog.findAll({
      attributes: [
        'success',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      where,
      group: ['success']
    });

    return {
      actionStats: actionStats.map(s => ({
        action: s.action,
        count: s.getDataValue('count')
      })),
      severityStats: severityStats.map(s => ({
        severity: s.severity,
        count: s.getDataValue('count')
      })),
      successStats: successStats.map(s => ({
        success: s.success,
        count: s.getDataValue('count')
      }))
    };
  }

  async cleanOldLogs(daysToKeep = 90) {
    const { Op } = require('sequelize');
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const deleted = await AuditLog.destroy({
      where: {
        createdAt: { [Op.lt]: cutoffDate }
      }
    });

    logger.info(`[Audit] 清理了 ${deleted} 条过期审计日志`);
    return deleted;
  }
}

module.exports = new AuditService();
