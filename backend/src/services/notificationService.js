const logger = require('../utils/logger');
const config = require('../config');
const { Op } = require('sequelize');
const moment = require('moment');

const {
  Appointment, Schedule, Doctor, Patient, User, Department,
  NotificationTemplate, NotificationRecord, NotificationSetting,
  UserDevice
} = require('../models');

const smsService = require('./enhancedSmsService');
const pushService = require('./pushService');
const queueService = require('./notificationQueueService');

class NotificationService {
  async renderTemplate(template, variables = {}) {
    let content = template.content;
    
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{{${key}}}`;
      content = content.replace(new RegExp(placeholder, 'g'), value || '');
    }
    
    return content;
  }

  async getTemplate(type, channel, language = 'zh-CN') {
    const template = await NotificationTemplate.findOne({
      where: {
        type: channel,
        triggerEvent: type,
        language,
        isActive: true
      }
    });

    return template;
  }

  async getUserSettings(userId, notificationType = null) {
    const where = { userId };
    if (notificationType) {
      where.notificationType = notificationType;
    }

    const settings = await NotificationSetting.findAll({ where });
    
    const defaultSettings = {
      channelSms: true,
      channelPush: true,
      channelEmail: false,
      channelInApp: true,
      isEnabled: true
    };

    if (!notificationType) {
      return settings;
    }

    const specific = settings.find(s => s.notificationType === notificationType);
    return specific ? { ...defaultSettings, ...specific.toJSON() } : defaultSettings;
  }

  async getUserChannels(userId, notificationType) {
    const settings = await this.getUserSettings(userId, notificationType);
    
    const channels = [];
    
    if (settings.isEnabled) {
      if (settings.channelSms) channels.push('sms');
      if (settings.channelPush) channels.push('push');
      if (settings.channelEmail) channels.push('email');
      if (settings.channelInApp) channels.push('in_app');
    }
    
    return channels;
  }

  async getAppointmentContext(appointment) {
    const patient = appointment.patient?.user;
    const doctor = appointment.schedule?.doctor?.user;
    const schedule = appointment.schedule;

    return {
      patientName: patient?.name || '',
      patientPhone: patient?.phone || '',
      doctorName: doctor?.name || '',
      doctorTitle: appointment.schedule?.doctor?.title || '',
      department: appointment.schedule?.doctor?.department?.name || '',
      date: appointment.appointmentDate,
      time: appointment.appointmentTime,
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      userId: patient?.id
    };
  }

  async sendNotification(options) {
    const {
      userId,
      notificationType,
      context,
      appointmentId,
      phone,
      channels
    } = options;

    const activeChannels = channels || await this.getUserChannels(userId, notificationType);
    
    if (activeChannels.length === 0) {
      logger.info(`[Notification] 用户 ${userId} 已关闭所有通知渠道，跳过发送`);
      return { success: true, skipped: true, reason: 'all_channels_disabled' };
    }

    const results = [];

    for (const channel of activeChannels) {
      const template = await this.getTemplate(notificationType, channel);
      
      if (!template) {
        logger.warn(`[Notification] 未找到模板: 类型=${notificationType}, 渠道=${channel}`);
        continue;
      }

      const content = await this.renderTemplate(template, context);
      
      const record = await NotificationRecord.create({
        userId,
        appointmentId,
        templateId: template.id,
        type: notificationType,
        channel,
        title: template.title,
        content,
        status: 'pending'
      });

      const jobData = {
        type: notificationType,
        channel,
        userId,
        appointmentId,
        recordId: record.id,
        phone: phone || context.patientPhone,
        title: template.title,
        content,
        context,
        templateCode: template.externalTemplateCode
      };

      await queueService.enqueueNotification(jobData);
      
      results.push({
        channel,
        recordId: record.id,
        success: true
      });
    }

    return {
      success: true,
      channels: results.map(r => r.channel),
      records: results.map(r => r.recordId)
    };
  }

  async processNotificationJob(job) {
    const { channel, phone, userId, title, content, context, recordId, templateCode, type } = job;

    logger.info(`[Notification] 处理通知任务: ${recordId}, 渠道: ${channel}`);

    try {
      await NotificationRecord.update(
        { status: 'sending', sentAt: new Date() },
        { where: { id: recordId } }
      );

      let result;
      let externalId = null;

      switch (channel) {
        case 'sms':
          result = await smsService.sendSms(phone, templateCode || 'SMS_DEFAULT', context);
          externalId = result.providerMessageId;
          break;

        case 'push':
          result = await pushService.sendPush(userId, title, content, {
            ...context,
            notificationType: type
          });
          externalId = result.notificationId;
          break;

        case 'in_app':
          result = { success: true };
          break;

        case 'email':
          result = { success: true, simulated: true };
          break;

        default:
          throw new Error(`不支持的渠道: ${channel}`);
      }

      if (result.success) {
        await NotificationRecord.update(
          {
            status: 'sent',
            externalMessageId: externalId,
            sentAt: new Date(),
            deliveryDuration: result.duration
          },
          { where: { id: recordId } }
        );

        logger.info(`[Notification] 通知发送成功: ${recordId}`);
        return { success: true };
      } else {
        throw new Error(result.errorMessage || '发送失败');
      }
    } catch (error) {
      logger.error(`[Notification] 通知发送失败: ${recordId}, 错误: ${error.message}`);
      
      const willRetry = await queueService.enqueueRetry(job, error);
      
      if (!willRetry) {
        await NotificationRecord.update(
          {
            status: 'failed',
            errorMessage: error.message,
            failedAt: new Date()
          },
          { where: { id: recordId } }
        );
      }

      return { success: false, error: error.message, willRetry };
    }
  }

  async sendAppointmentSuccessNotification(appointmentId) {
    const appointment = await Appointment.findByPk(appointmentId, {
      include: [
        {
          model: Patient,
          as: 'patient',
          include: [{ model: User, as: 'user' }]
        },
        {
          model: Schedule,
          as: 'schedule',
          include: [
            {
              model: Doctor,
              as: 'doctor',
              include: [
                { model: User, as: 'user' },
                { model: Department, as: 'department' }
              ]
            }
          ]
        }
      ]
    });

    if (!appointment) {
      throw new Error(`预约不存在: ${appointmentId}`);
    }

    const context = await this.getAppointmentContext(appointment);

    return this.sendNotification({
      userId: context.userId,
      appointmentId,
      notificationType: 'appointment_success',
      context,
      phone: context.patientPhone
    });
  }

  async sendDayBeforeReminder(appointment) {
    const context = await this.getAppointmentContext(appointment);

    return this.sendNotification({
      userId: context.userId,
      appointmentId: appointment.id,
      notificationType: 'day_before',
      context,
      phone: context.patientPhone
    });
  }

  async sendHourBeforeReminder(appointment) {
    const context = await this.getAppointmentContext(appointment);

    return this.sendNotification({
      userId: context.userId,
      appointmentId: appointment.id,
      notificationType: 'hour_before',
      context,
      phone: context.patientPhone
    });
  }

  async sendCancellationNotification(appointment, reason = '用户主动取消') {
    const context = await this.getAppointmentContext(appointment);
    context.cancelReason = reason;

    return this.sendNotification({
      userId: context.userId,
      appointmentId: appointment.id,
      notificationType: 'appointment_cancelled',
      context,
      phone: context.patientPhone
    });
  }

  async updateNotificationRecord(notificationId, data) {
    return NotificationRecord.update(data, {
      where: { id: notificationId }
    });
  }

  async recordOpen(notificationId) {
    return NotificationRecord.increment('openCount', {
      where: { id: notificationId }
    });
  }

  async recordClick(notificationId) {
    return NotificationRecord.increment('clickCount', {
      where: { id: notificationId }
    });
  }

  async updateUserSettings(userId, notificationType, settings) {
    const [record] = await NotificationSetting.findOrCreate({
      where: { userId, notificationType },
      defaults: { ...settings }
    });

    if (!record.isNewRecord) {
      await record.update(settings);
    }

    return record;
  }

  async getNotificationStats(startDate, endDate) {
    const where = {};
    
    if (startDate) {
      where.createdAt = { [Op.gte]: startDate };
    }
    if (endDate) {
      if (!where.createdAt) where.createdAt = {};
      where.createdAt[Op.lte] = endDate;
    }

    const total = await NotificationRecord.count({ where });
    
    const sent = await NotificationRecord.count({
      where: { ...where, status: 'sent' }
    });

    const failed = await NotificationRecord.count({
      where: { ...where, status: 'failed' }
    });

    const openedCount = await NotificationRecord.count({
      where: { ...where, openCount: { [Op.gt]: 0 } }
    });

    const openedTotal = await NotificationRecord.sum('openCount', {
      where: { ...where, openCount: { [Op.gt]: 0 } }
    }) || 0;

    const clickedCount = await NotificationRecord.count({
      where: { ...where, clickCount: { [Op.gt]: 0 } }
    });

    const clickedTotal = await NotificationRecord.sum('clickCount', {
      where: { ...where, clickCount: { [Op.gt]: 0 } }
    }) || 0;

    return {
      total,
      sent,
      failed,
      openedCount,
      openedTotal,
      clickedCount,
      clickedTotal,
      deliveryRate: total > 0 ? ((sent / total) * 100).toFixed(2) : '0.00',
      openRate: total > 0 ? ((openedCount / total) * 100).toFixed(2) : '0.00',
      clickRate: total > 0 ? ((clickedCount / total) * 100).toFixed(2) : '0.00',
      conversionRate: openedCount > 0 ? ((clickedCount / openedCount) * 100).toFixed(2) : '0.00'
    };
  }
}

module.exports = new NotificationService();
