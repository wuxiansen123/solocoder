const logger = require('../utils/logger');
const { Op } = require('sequelize');

const {
  NotificationTemplate, NotificationRecord, NotificationSetting,
  Appointment, Schedule, Doctor, Patient, User, Department
} = require('../models');

const notificationService = require('../services/notificationService');
const queueService = require('../services/notificationQueueService');
const reminderScheduler = require('../services/reminderScheduler');
const pushService = require('../services/pushService');

class NotificationController {
  async getTemplates(req, res) {
    try {
      const { type, channel, isActive } = req.query;
      const where = {};

      if (type) where.type = type;
      if (channel) where.channel = channel;
      if (isActive !== undefined) where.isActive = isActive === 'true';

      const templates = await NotificationTemplate.findAll({
        where,
        order: [['createdAt', 'DESC']]
      });

      return res.status(200).json({
        success: true,
        data: templates
      });
    } catch (error) {
      logger.error('获取通知模板失败:', error);
      return res.status(500).json({
        success: false,
        message: '获取通知模板失败',
        error: error.message
      });
    }
  }

  async getTemplate(req, res) {
    try {
      const { id } = req.params;
      
      const template = await NotificationTemplate.findByPk(id);
      
      if (!template) {
        return res.status(404).json({
          success: false,
          message: '模板不存在'
        });
      }

      return res.status(200).json({
        success: true,
        data: template
      });
    } catch (error) {
      logger.error('获取通知模板失败:', error);
      return res.status(500).json({
        success: false,
        message: '获取通知模板失败',
        error: error.message
      });
    }
  }

  async createTemplate(req, res) {
    try {
      const {
        name, type, channel, triggerEvent, title, content,
        externalTemplateCode, language, variables, isActive
      } = req.body;

      const template = await NotificationTemplate.create({
        name,
        type,
        channel,
        triggerEvent,
        title,
        content,
        externalTemplateCode,
        language: language || 'zh-CN',
        variables: variables || [],
        isActive: isActive !== undefined ? isActive : true
      });

      logger.info(`创建通知模板成功: ${template.id}`);

      return res.status(201).json({
        success: true,
        data: template,
        message: '模板创建成功'
      });
    } catch (error) {
      logger.error('创建通知模板失败:', error);
      return res.status(500).json({
        success: false,
        message: '创建通知模板失败',
        error: error.message
      });
    }
  }

  async updateTemplate(req, res) {
    try {
      const { id } = req.params;
      const updateData = req.body;

      const template = await NotificationTemplate.findByPk(id);
      
      if (!template) {
        return res.status(404).json({
          success: false,
          message: '模板不存在'
        });
      }

      await template.update(updateData);

      logger.info(`更新通知模板成功: ${id}`);

      return res.status(200).json({
        success: true,
        data: template,
        message: '模板更新成功'
      });
    } catch (error) {
      logger.error('更新通知模板失败:', error);
      return res.status(500).json({
        success: false,
        message: '更新通知模板失败',
        error: error.message
      });
    }
  }

  async deleteTemplate(req, res) {
    try {
      const { id } = req.params;

      const template = await NotificationTemplate.findByPk(id);
      
      if (!template) {
        return res.status(404).json({
          success: false,
          message: '模板不存在'
        });
      }

      await template.destroy();

      logger.info(`删除通知模板成功: ${id}`);

      return res.status(200).json({
        success: true,
        message: '模板删除成功'
      });
    } catch (error) {
      logger.error('删除通知模板失败:', error);
      return res.status(500).json({
        success: false,
        message: '删除通知模板失败',
        error: error.message
      });
    }
  }

  async getNotificationRecords(req, res) {
    try {
      const { userId, appointmentId, status, startDate, endDate, page = 1, pageSize = 20 } = req.query;
      
      const where = {};
      
      if (userId) where.userId = userId;
      if (appointmentId) where.appointmentId = appointmentId;
      if (status) where.status = status;
      
      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) where.createdAt[Op.gte] = new Date(startDate);
        if (endDate) where.createdAt[Op.lte] = new Date(endDate);
      }

      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);

      const { count, rows } = await NotificationRecord.findAndCountAll({
        where,
        order: [['createdAt', 'DESC']],
        offset,
        limit
      });

      return res.status(200).json({
        success: true,
        data: {
          records: rows,
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / parseInt(pageSize))
          }
        }
      });
    } catch (error) {
      logger.error('获取通知记录失败:', error);
      return res.status(500).json({
        success: false,
        message: '获取通知记录失败',
        error: error.message
      });
    }
  }

  async getNotificationStats(req, res) {
    try {
      const { startDate, endDate, groupBy } = req.query;
      
      let start = startDate ? new Date(startDate) : null;
      let end = endDate ? new Date(endDate) : null;

      if (!start) {
        start = new Date();
        start.setHours(0, 0, 0, 0);
      }
      if (!end) {
        end = new Date();
      }

      const stats = await notificationService.getNotificationStats(start, end);

      const queueStats = await queueService.getQueueStats();

      return res.status(200).json({
        success: true,
        data: {
          delivery: stats,
          queue: queueStats
        }
      });
    } catch (error) {
      logger.error('获取通知统计失败:', error);
      return res.status(500).json({
        success: false,
        message: '获取通知统计失败',
        error: error.message
      });
    }
  }

  async recordNotificationOpen(req, res) {
    try {
      const { id } = req.params;
      
      await notificationService.recordOpen(id);

      return res.status(200).json({
        success: true,
        message: '通知打开记录已更新'
      });
    } catch (error) {
      logger.error('记录通知打开失败:', error);
      return res.status(500).json({
        success: false,
        message: '记录通知打开失败',
        error: error.message
      });
    }
  }

  async recordNotificationClick(req, res) {
    try {
      const { id } = req.params;
      
      await notificationService.recordClick(id);

      return res.status(200).json({
        success: true,
        message: '通知点击记录已更新'
      });
    } catch (error) {
      logger.error('记录通知点击失败:', error);
      return res.status(500).json({
        success: false,
        message: '记录通知点击失败',
        error: error.message
      });
    }
  }

  async getUserSettings(req, res) {
    try {
      const userId = req.user?.id || req.params.userId;
      const { notificationType } = req.query;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: '缺少用户ID'
        });
      }

      const settings = await notificationService.getUserSettings(userId, notificationType);

      return res.status(200).json({
        success: true,
        data: settings
      });
    } catch (error) {
      logger.error('获取用户通知设置失败:', error);
      return res.status(500).json({
        success: false,
        message: '获取用户通知设置失败',
        error: error.message
      });
    }
  }

  async updateUserSettings(req, res) {
    try {
      const userId = req.user?.id || req.params.userId;
      const { notificationType, ...settings } = req.body;

      if (!userId || !notificationType) {
        return res.status(400).json({
          success: false,
          message: '缺少必要参数'
        });
      }

      const updated = await notificationService.updateUserSettings(userId, notificationType, settings);

      logger.info(`更新用户通知设置成功: userId=${userId}, type=${notificationType}`);

      return res.status(200).json({
        success: true,
        data: updated,
        message: '用户通知设置更新成功'
      });
    } catch (error) {
      logger.error('更新用户通知设置失败:', error);
      return res.status(500).json({
        success: false,
        message: '更新用户通知设置失败',
        error: error.message
      });
    }
  }

  async triggerManualReminder(req, res) {
    try {
      const { appointmentId, type } = req.body;

      if (!appointmentId) {
        return res.status(400).json({
          success: false,
          message: '缺少预约ID'
        });
      }

      const result = await reminderScheduler.triggerManualReminder(appointmentId, type || 'day_before');

      logger.info(`手动触发提醒成功: appointmentId=${appointmentId}, type=${type}`);

      return res.status(200).json({
        success: true,
        data: result,
        message: '提醒已发送'
      });
    } catch (error) {
      logger.error('手动触发提醒失败:', error);
      return res.status(500).json({
        success: false,
        message: '手动触发提醒失败',
        error: error.message
      });
    }
  }

  async triggerBatchReminders(req, res) {
    try {
      const { type, startDate, endDate } = req.body;

      if (!type) {
        return res.status(400).json({
          success: false,
          message: '缺少提醒类型'
        });
      }

      const result = await reminderScheduler.triggerBatchReminders(type, startDate, endDate);

      logger.info(`批量触发提醒成功: type=${type}, total=${result.total}`);

      return res.status(200).json({
        success: true,
        data: result,
        message: '批量提醒已发送'
      });
    } catch (error) {
      logger.error('批量触发提醒失败:', error);
      return res.status(500).json({
        success: false,
        message: '批量触发提醒失败',
        error: error.message
      });
    }
  }

  async sendTestNotification(req, res) {
    try {
      const { phone, templateCode, templateParams, channels } = req.body;

      if (!phone && !channels?.includes('push')) {
        return res.status(400).json({
          success: false,
          message: '缺少手机号或推送渠道'
        });
      }

      const results = {};

      if (channels?.includes('sms') || (!channels && phone)) {
        const smsService = require('../services/enhancedSmsService');
        results.sms = await smsService.sendSms(phone, templateCode, templateParams);
      }

      if (channels?.includes('push') && req.user?.id) {
        const title = '测试推送';
        const content = JSON.stringify(templateParams) || '这是一条测试推送消息';
        results.push = await pushService.sendPush(req.user.id, title, content, { type: 'test' });
      }

      return res.status(200).json({
        success: true,
        data: results,
        message: '测试通知已发送'
      });
    } catch (error) {
      logger.error('发送测试通知失败:', error);
      return res.status(500).json({
        success: false,
        message: '发送测试通知失败',
        error: error.message
      });
    }
  }

  async registerDevice(req, res) {
    try {
      const userId = req.user?.id;
      const { deviceId, deviceType, deviceName, pushToken, pushProvider } = req.body;

      if (!deviceId || !deviceType) {
        return res.status(400).json({
          success: false,
          message: '缺少必要参数'
        });
      }

      const result = await pushService.registerDevice(userId, {
        deviceId,
        deviceType,
        deviceName,
        pushToken,
        pushProvider
      });

      return res.status(200).json({
        success: result.success,
        data: result.device,
        message: result.success ? '设备注册成功' : '设备注册失败'
      });
    } catch (error) {
      logger.error('设备注册失败:', error);
      return res.status(500).json({
        success: false,
        message: '设备注册失败',
        error: error.message
      });
    }
  }

  async unregisterDevice(req, res) {
    try {
      const { deviceId } = req.params;

      if (!deviceId) {
        return res.status(400).json({
          success: false,
          message: '缺少设备ID'
        });
      }

      const result = await pushService.unregisterDevice(deviceId);

      return res.status(200).json({
        success: result.success,
        message: result.success ? '设备注销成功' : '设备注销失败'
      });
    } catch (error) {
      logger.error('设备注销失败:', error);
      return res.status(500).json({
        success: false,
        message: '设备注销失败',
        error: error.message
      });
    }
  }

  async getQueueStatus(req, res) {
    try {
      const stats = await queueService.getQueueStats();

      return res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error) {
      logger.error('获取队列状态失败:', error);
      return res.status(500).json({
        success: false,
        message: '获取队列状态失败',
        error: error.message
      });
    }
  }

  async clearQueue(req, res) {
    try {
      const result = await queueService.clearQueue();

      return res.status(200).json({
        success: result,
        message: result ? '队列已清空' : '清空队列失败'
      });
    } catch (error) {
      logger.error('清空队列失败:', error);
      return res.status(500).json({
        success: false,
        message: '清空队列失败',
        error: error.message
      });
    }
  }
}

module.exports = new NotificationController();
