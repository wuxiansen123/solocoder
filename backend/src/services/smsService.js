const logger = require('../utils/logger');
const config = require('../config');

class SmsService {
  generateCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async sendSms(phone, code, type = 'login') {
    try {
      logger.info(`发送短信: ${phone}, 验证码: ${code}, 类型: ${type}`);
      
      if (config.app.env === 'development') {
        logger.warn(`开发环境，模拟发送短信: ${code}`);
        return true;
      }

      return true;
    } catch (error) {
      logger.error('发送短信失败:', error);
      throw error;
    }
  }

  async sendAppointmentReminder(phone, appointmentInfo) {
    try {
      const message = `【医疗预约系统】您的预约已确认，就诊时间：${appointmentInfo.date} ${appointmentInfo.time}，医生：${appointmentInfo.doctorName}，请准时就诊。`;
      
      logger.info(`发送预约提醒短信: ${phone}, 消息: ${message}`);
      
      if (config.app.env === 'development') {
        logger.warn(`开发环境，模拟发送提醒短信`);
        return true;
      }

      return true;
    } catch (error) {
      logger.error('发送预约提醒失败:', error);
      throw error;
    }
  }
}

module.exports = new SmsService();
