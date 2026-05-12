const logger = require('../utils/logger');
const config = require('../config');
const { Op } = require('sequelize');
const cron = require('node-cron');
const moment = require('moment');

const {
  Appointment, Schedule, Doctor, Patient, User, Department
} = require('../models');

const notificationService = require('./notificationService');
const queueService = require('./notificationQueueService');

class ReminderScheduler {
  constructor() {
    this.dayBeforeMinutes = config.notification.defaultReminderMinutes.dayBefore;
    this.hourBeforeMinutes = config.notification.defaultReminderMinutes.hourBefore;
    this.batchSize = config.notification.batchSize || 100;
    this.isRunning = false;
    this.jobs = [];
  }

  start() {
    if (this.isRunning) {
      logger.info('[Scheduler] 提醒调度器已在运行中');
      return;
    }

    logger.info('[Scheduler] 启动提醒调度器...');

    this.jobs.push(cron.schedule('* * * * *', () => this.checkImmediateReminders()));

    this.jobs.push(cron.schedule('0 9 * * *', () => this.sendDayBeforeReminders()));

    this.jobs.push(cron.schedule('*/15 * * * *', () => this.sendHourBeforeReminders()));

    this.jobs.push(cron.schedule('*/5 * * * *', () => queueService.processRetryQueue()));

    this.jobs.push(cron.schedule('*/1 * * * *', () => this.processQueueWorker()));

    this.isRunning = true;
    logger.info('[Scheduler] 提醒调度器已启动');
  }

  stop() {
    logger.info('[Scheduler] 停止提醒调度器...');
    
    for (const job of this.jobs) {
      job.stop();
    }
    
    this.jobs = [];
    this.isRunning = false;
    
    logger.info('[Scheduler] 提醒调度器已停止');
  }

  async checkImmediateReminders() {
    logger.debug('[Scheduler] 检查即时提醒');
    
    try {
      const now = moment();
      const hourBefore = moment().add(this.hourBeforeMinutes, 'minutes');
      const dayBefore = moment().add(this.dayBeforeMinutes, 'minutes');

      const hourBeforeAppointments = await Appointment.findAll({
        where: {
          status: { [Op.in]: ['pending', 'confirmed'] },
          hourBeforeReminderSent: { [Op.not]: true },
          [Op.and]: [
            this._buildDateTimeCondition(now, hourBefore)
          ]
        },
        include: this._buildIncludeOptions(),
        limit: this.batchSize
      });

      for (const appointment of hourBeforeAppointments) {
        await notificationService.sendHourBeforeReminder(appointment);
        await appointment.update({ hourBeforeReminderSent: true });
      }

      logger.debug(`[Scheduler] 即时提醒检查完成，处理 ${hourBeforeAppointments.length} 条`);
    } catch (error) {
      logger.error('[Scheduler] 即时提醒检查失败:', error);
    }
  }

  async sendDayBeforeReminders() {
    logger.info('[Scheduler] 开始发送就诊前1天提醒');

    try {
      const tomorrow = moment().add(1, 'day').format('YYYY-MM-DD');

      const appointments = await Appointment.findAll({
        where: {
          status: { [Op.in]: ['pending', 'confirmed'] },
          appointmentDate: tomorrow,
          dayBeforeReminderSent: { [Op.not]: true }
        },
        include: this._buildIncludeOptions()
      });

      logger.info(`[Scheduler] 找到 ${appointments.length} 条待发送的就诊前1天提醒`);

      for (const appointment of appointments) {
        try {
          await notificationService.sendDayBeforeReminder(appointment);
          await appointment.update({ dayBeforeReminderSent: true });
          logger.info(`[Scheduler] 就诊前1天提醒已发送: ${appointment.id}`);
        } catch (error) {
          logger.error(`[Scheduler] 发送就诊前1天提醒失败: ${appointment.id}`, error);
        }
      }

      logger.info(`[Scheduler] 就诊前1天提醒发送完成，共 ${appointments.length} 条`);
      return appointments.length;
    } catch (error) {
      logger.error('[Scheduler] 发送就诊前1天提醒失败:', error);
      throw error;
    }
  }

  async sendHourBeforeReminders() {
    logger.info('[Scheduler] 开始发送就诊前1小时提醒');

    try {
      const now = moment();
      const startTime = moment().add(this.hourBeforeMinutes - 15, 'minutes');
      const endTime = moment().add(this.hourBeforeMinutes, 'minutes');

      const appointments = await Appointment.findAll({
        where: {
          status: { [Op.in]: ['pending', 'confirmed'] },
          hourBeforeReminderSent: { [Op.not]: true },
          [Op.and]: [
            this._buildDateTimeCondition(startTime, endTime)
          ]
        },
        include: this._buildIncludeOptions(),
        limit: this.batchSize
      });

      logger.info(`[Scheduler] 找到 ${appointments.length} 条待发送的就诊前1小时提醒`);

      for (const appointment of appointments) {
        try {
          await notificationService.sendHourBeforeReminder(appointment);
          await appointment.update({ hourBeforeReminderSent: true });
          logger.info(`[Scheduler] 就诊前1小时提醒已发送: ${appointment.id}`);
        } catch (error) {
          logger.error(`[Scheduler] 发送就诊前1小时提醒失败: ${appointment.id}`, error);
        }
      }

      logger.info(`[Scheduler] 就诊前1小时提醒发送完成，共 ${appointments.length} 条`);
      return appointments.length;
    } catch (error) {
      logger.error('[Scheduler] 发送就诊前1小时提醒失败:', error);
      throw error;
    }
  }

  _buildIncludeOptions() {
    return [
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
    ];
  }

  _buildDateTimeCondition(startTime, endTime) {
    const startDate = startTime.format('YYYY-MM-DD');
    const endDate = endTime.format('YYYY-MM-DD');
    const startTimeStr = startTime.format('HH:mm:ss');
    const endTimeStr = endTime.format('HH:mm:ss');

    if (startDate === endDate) {
      return {
        appointmentDate: startDate,
        appointmentTime: {
          [Op.between]: [startTimeStr, endTimeStr]
        }
      };
    }

    return {
      [Op.or]: [
        {
          appointmentDate: startDate,
          appointmentTime: { [Op.gte]: startTimeStr }
        },
        {
          appointmentDate: endDate,
          appointmentTime: { [Op.lte]: endTimeStr }
        }
      ]
    };
  }

  async processQueueWorker() {
    let processedCount = 0;
    
    try {
      while (processedCount < this.batchSize) {
        const job = await queueService.dequeueNotification();
        
        if (!job) {
          break;
        }

        try {
          const result = await notificationService.processNotificationJob(job);
          processedCount++;
          
          if (!result.success && result.willRetry) {
            logger.debug(`[Worker] 任务将重试: ${job.id}`);
          }
        } catch (error) {
          logger.error(`[Worker] 处理任务失败: ${job.id}`, error);
        }
      }
    } catch (error) {
      logger.error('[Worker] 队列处理失败:', error);
    }
  }

  async triggerManualReminder(appointmentId, type = 'day_before') {
    const appointment = await Appointment.findByPk(appointmentId, {
      include: this._buildIncludeOptions()
    });

    if (!appointment) {
      throw new Error(`预约不存在: ${appointmentId}`);
    }

    let result;
    
    switch (type) {
      case 'success':
        result = await notificationService.sendAppointmentSuccessNotification(appointmentId);
        break;
      case 'day_before':
        result = await notificationService.sendDayBeforeReminder(appointment);
        break;
      case 'hour_before':
        result = await notificationService.sendHourBeforeReminder(appointment);
        break;
      default:
        throw new Error(`不支持的提醒类型: ${type}`);
    }

    logger.info(`[Scheduler] 手动触发提醒成功: ${appointmentId}, 类型: ${type}`);
    
    return result;
  }

  async triggerBatchReminders(type, startDate, endDate) {
    const where = {
      status: { [Op.in]: ['pending', 'confirmed'] }
    };

    if (startDate) {
      where.appointmentDate = { [Op.gte]: startDate };
    }
    if (endDate) {
      where.appointmentDate = where.appointmentDate || {};
      where.appointmentDate[Op.lte] = endDate;
    }

    const appointments = await Appointment.findAll({
      where,
      include: this._buildIncludeOptions()
    });

    logger.info(`[Scheduler] 批量提醒: 找到 ${appointments.length} 条预约`);

    let successCount = 0;
    let failCount = 0;

    for (const appointment of appointments) {
      try {
        if (type === 'day_before') {
          await notificationService.sendDayBeforeReminder(appointment);
        } else if (type === 'hour_before') {
          await notificationService.sendHourBeforeReminder(appointment);
        }
        successCount++;
      } catch (error) {
        logger.error(`[Scheduler] 批量提醒失败: ${appointment.id}`, error);
        failCount++;
      }
    }

    return {
      total: appointments.length,
      successCount,
      failCount
    };
  }
}

module.exports = new ReminderScheduler();
