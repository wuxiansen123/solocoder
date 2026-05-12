const logger = require('../utils/logger');
const { Appointment, Schedule, Doctor, Patient, User } = require('../models');
const smsService = require('./smsService');
const { Op } = require('sequelize');
const moment = require('moment');

class ReminderService {
  async sendSuccessReminder(appointmentId) {
    try {
      const appointment = await Appointment.findByPk(appointmentId, {
        include: [
          {
            model: Schedule,
            as: 'schedule',
            include: [
              {
                model: Doctor,
                as: 'doctor',
                include: [
                  { model: User, as: 'user' }
                ]
              }
            ]
          },
          {
            model: Patient,
            as: 'patient',
            include: [
              { model: User, as: 'user' }
            ]
          }
        ]
      });

      if (!appointment) {
        logger.error(`预约不存在: ${appointmentId}`);
        return false;
      }

      const patientPhone = appointment.patient.user.phone;
      const appointmentInfo = {
        date: appointment.appointmentDate,
        time: appointment.appointmentTime,
        doctorName: appointment.schedule.doctor.user.name
      };

      await smsService.sendAppointmentReminder(patientPhone, appointmentInfo);
      
      logger.info(`预约成功提醒已发送: ${appointmentId}`);
      return true;
    } catch (error) {
      logger.error('发送预约成功提醒失败:', error);
      throw error;
    }
  }

  async sendDayBeforeReminder() {
    try {
      const tomorrow = moment().add(1, 'day').format('YYYY-MM-DD');
      
      const appointments = await Appointment.findAll({
        where: {
          status: { [Op.in]: ['pending', 'confirmed'] },
          appointmentDate: tomorrow,
          reminderSent: false
        },
        include: [
          {
            model: Schedule,
            as: 'schedule',
            include: [
              {
                model: Doctor,
                as: 'doctor',
                include: [
                  { model: User, as: 'user' }
                ]
              }
            ]
          },
          {
            model: Patient,
            as: 'patient',
            include: [
              { model: User, as: 'user' }
            ]
          }
        ]
      });

      for (const appointment of appointments) {
        try {
          const patientPhone = appointment.patient.user.phone;
          const appointmentInfo = {
            date: appointment.appointmentDate,
            time: appointment.appointmentTime,
            doctorName: appointment.schedule.doctor.user.name
          };

          await smsService.sendAppointmentReminder(patientPhone, appointmentInfo);
          
          await appointment.update({ reminderSent: true });
          
          logger.info(`就诊前1天提醒已发送: ${appointment.id}`);
        } catch (error) {
          logger.error(`发送提醒失败: ${appointment.id}`, error);
        }
      }

      logger.info(`共发送 ${appointments.length} 条就诊前提醒`);
      return appointments.length;
    } catch (error) {
      logger.error('发送就诊前提醒失败:', error);
      throw error;
    }
  }

  async scheduleReminders() {
    logger.info('启动定时提醒任务');
    
    setInterval(async () => {
      try {
        const hour = new Date().getHours();
        if (hour === 9) {
          logger.info('执行每日定时提醒任务');
          await this.sendDayBeforeReminder();
        }
      } catch (error) {
        logger.error('定时提醒任务执行失败:', error);
      }
    }, 60 * 60 * 1000);
  }
}

module.exports = new ReminderService();
