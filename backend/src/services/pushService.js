const logger = require('../utils/logger');
const config = require('../config');
const { v4: uuidv4 } = require('uuid');
const { UserDevice } = require('../models');

class PushService {
  constructor() {
    this.provider = config.push.provider || 'jpush';
    this.config = config.push;
  }

  async sendPush(userId, title, content, extras = {}) {
    const notificationId = uuidv4();
    const startTime = Date.now();

    logger.info(`[Push] 准备发送推送: ${userId}, 标题: ${title}`);

    const devices = await UserDevice.findAll({
      where: {
        userId,
        isActive: true,
        pushToken: { [require('sequelize').Op.ne]: null }
      }
    });

    if (devices.length === 0) {
      logger.warn(`[Push] 用户 ${userId} 没有活跃的设备，跳过推送`);
      return {
        success: true,
        notificationId,
        devicesSent: 0,
        skipped: true,
        reason: 'no_active_devices'
      };
    }

    if (config.app.env === 'development') {
      logger.warn(`[Push] 开发环境，模拟发送推送`);
      logger.info(`[Push] 设备数: ${devices.length}, 内容: ${content}`);
      
      return {
        success: true,
        notificationId,
        providerMessageId: `DEV_${notificationId}`,
        devicesSent: devices.length,
        duration: Date.now() - startTime,
        simulated: true
      };
    }

    try {
      const results = [];
      
      for (const device of devices) {
        try {
          let result;
          
          if (device.pushProvider === 'jpush' || (this.provider === 'jpush' && !device.pushProvider)) {
            result = await this.sendWithJPush(device.pushToken, title, content, extras);
          } else if (device.pushProvider === 'getui' || (this.provider === 'getui' && !device.pushProvider)) {
            result = await this.sendWithGetui(device.pushToken, title, content, extras);
          } else if (device.pushProvider === 'apns') {
            result = await this.sendWithAPNS(device.pushToken, title, content, extras);
          } else if (device.pushProvider === 'fcm') {
            result = await this.sendWithFCM(device.pushToken, title, content, extras);
          } else {
            result = await this.sendWithJPush(device.pushToken, title, content, extras);
          }
          
          results.push({
            deviceId: device.deviceId,
            success: result.success,
            providerMessageId: result.messageId,
            error: result.error
          });
        } catch (error) {
          logger.error(`[Push] 设备推送失败: ${device.deviceId}`, error);
          results.push({
            deviceId: device.deviceId,
            success: false,
            error: error.message
          });
        }
      }

      const successCount = results.filter(r => r.success).length;
      const duration = Date.now() - startTime;

      logger.info(`[Push] 推送完成: 成功 ${successCount}/${devices.length}, 耗时: ${duration}ms`);

      return {
        success: successCount > 0,
        notificationId,
        devicesSent: successCount,
        devicesTotal: devices.length,
        results,
        duration
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`[Push] 推送发送失败: ${error.message}`);

      return {
        success: false,
        notificationId,
        errorCode: error.code || 'UNKNOWN_ERROR',
        errorMessage: error.message,
        duration
      };
    }
  }

  async sendWithJPush(registrationId, title, content, extras = {}) {
    const JPush = require('jpush-sdk');
    
    const client = JPush.buildClient(
      this.config.jpush.appKey,
      this.config.jpush.masterSecret
    );

    return new Promise((resolve, reject) => {
      client.push()
        .setPlatform(JPush.ALL)
        .setAudience(JPush.registration_id(registrationId))
        .setNotification(
          JPush.notification(title, {
            alert: content,
            extras
          })
        )
        .send((err, res) => {
          if (err) {
            reject(new Error(err.message));
          } else {
            resolve({
              success: true,
              messageId: res.msg_id
            });
          }
        });
    });
  }

  async sendWithGetui(cid, title, content, extras = {}) {
    const GeTui = require('gt-push-sdk');
    
    const gt = new GeTui.GeTui(
      this.config.getui.appId,
      this.config.getui.appKey,
      this.config.getui.masterSecret
    );

    const template = new GeTui.NotificationTemplate({
      appId: this.config.getui.appId,
      appKey: this.config.getui.appKey,
      title,
      text: content,
      transmissionContent: JSON.stringify(extras),
      isRing: true,
      isVibrate: true,
      isClearable: true
    });

    const message = new GeTui.SingleMessage({
      isOffline: true,
      offlineExpireTime: 3600 * 12 * 1000,
      data: template
    });

    const target = {
      cid
    };

    const result = await gt.pushMessageToSingle(message, target);
    
    return {
      success: result.result === 'ok',
      messageId: result.taskId
    };
  }

  async sendWithAPNS(deviceToken, title, content, extras = {}) {
    const apn = require('apn');
    
    const options = {
      token: {
        key: this.config.apns.p8Path,
        keyId: this.config.apns.keyId,
        teamId: this.config.apns.teamId
      },
      production: this.config.apns.production
    };

    const apnProvider = new apn.Provider(options);

    const notification = new apn.Notification();
    notification.topic = this.config.apns.topic;
    notification.title = title;
    notification.body = content;
    notification.sound = 'default';
    notification.payload = extras;

    const result = await apnProvider.send(notification, deviceToken);
    apnProvider.shutdown();

    if (result.sent.length > 0) {
      return {
        success: true,
        messageId: result.sent[0].response?.apnsId
      };
    }

    throw new Error(result.failed[0]?.response?.reason || 'APNS 推送失败');
  }

  async sendWithFCM(registrationToken, title, content, extras = {}) {
    const admin = require('firebase-admin');

    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.applicationDefault()
      });
    }

    const message = {
      notification: {
        title,
        body: content
      },
      data: extras,
      token: registrationToken
    };

    const response = await admin.messaging().send(message);
    
    return {
      success: true,
      messageId: response
    };
  }

  async sendBatchPush(userIds, title, content, extras = {}) {
    const results = [];
    
    for (const userId of userIds) {
      const result = await this.sendPush(userId, title, content, extras);
      results.push(result);
    }
    
    return results;
  }

  async sendAppointmentSuccess(userId, params) {
    const title = '预约成功通知';
    const content = `您已成功预约${params.doctorName || '医生'}医生\n就诊时间：${params.date || ''} ${params.time || ''}`;
    const extras = {
      type: 'appointment_success',
      appointmentId: params.appointmentId,
      action: 'view_appointment'
    };

    return this.sendPush(userId, title, content, extras);
  }

  async sendDayBeforeReminder(userId, params) {
    const title = '就诊提醒';
    const content = `明天${params.time || ''}有预约\n医生：${params.doctorName || ''}\n科室：${params.department || ''}`;
    const extras = {
      type: 'day_before_reminder',
      appointmentId: params.appointmentId,
      action: 'view_appointment'
    };

    return this.sendPush(userId, title, content, extras);
  }

  async sendHourBeforeReminder(userId, params) {
    const title = '即将就诊提醒';
    const content = `${params.time || ''}有${params.doctorName || '医生'}的预约\n请准时前往${params.department || ''}`;
    const extras = {
      type: 'hour_before_reminder',
      appointmentId: params.appointmentId,
      action: 'view_appointment'
    };

    return this.sendPush(userId, title, content, extras);
  }

  async sendCancellationNotice(userId, params) {
    const title = '预约已取消';
    const content = `您的预约已取消\n原时间：${params.date || ''} ${params.time || ''}\n原因：${params.cancelReason || '用户主动取消'}`;
    const extras = {
      type: 'appointment_cancelled',
      appointmentId: params.appointmentId,
      action: 'view_appointments'
    };

    return this.sendPush(userId, title, content, extras);
  }

  async registerDevice(userId, deviceInfo) {
    try {
      const [device, created] = await UserDevice.findOrCreate({
        where: { deviceId: deviceInfo.deviceId },
        defaults: {
          userId,
          deviceId: deviceInfo.deviceId,
          deviceType: deviceInfo.deviceType,
          deviceName: deviceInfo.deviceName,
          pushToken: deviceInfo.pushToken,
          pushProvider: deviceInfo.pushProvider || this.provider,
          lastActiveAt: new Date()
        }
      });

      if (!created) {
        await device.update({
          userId,
          pushToken: deviceInfo.pushToken,
          pushProvider: deviceInfo.pushProvider || this.provider,
          deviceName: deviceInfo.deviceName,
          lastActiveAt: new Date(),
          isActive: true
        });
      }

      logger.info(`[Push] 设备注册成功: ${deviceInfo.deviceId}`);
      
      return {
        success: true,
        device: device.toJSON()
      };
    } catch (error) {
      logger.error(`[Push] 设备注册失败: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async unregisterDevice(deviceId) {
    try {
      const device = await UserDevice.findOne({ where: { deviceId } });
      
      if (device) {
        await device.update({ isActive: false });
      }

      logger.info(`[Push] 设备注销成功: ${deviceId}`);
      
      return { success: true };
    } catch (error) {
      logger.error(`[Push] 设备注销失败: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new PushService();
