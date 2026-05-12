const logger = require('../utils/logger');
const config = require('../config');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

class EnhancedSmsService {
  constructor() {
    this.provider = config.sms.provider || 'aliyun';
    this.config = config.sms;
  }

  async sendSms(phone, templateCode, templateParams = {}) {
    const notificationId = uuidv4();
    const startTime = Date.now();

    logger.info(`[SMS] 准备发送短信: ${phone}, 模板: ${templateCode}`);

    if (config.app.env === 'development') {
      logger.warn(`[SMS] 开发环境，模拟发送短信`);
      logger.info(`[SMS] 手机号: ${phone}, 模板参数: ${JSON.stringify(templateParams)}`);
      
      return {
        success: true,
        notificationId,
        providerMessageId: `DEV_${notificationId}`,
        duration: Date.now() - startTime,
        simulated: true
      };
    }

    try {
      let result;
      
      if (this.provider === 'aliyun') {
        result = await this.sendWithAliyun(phone, templateCode, templateParams);
      } else if (this.provider === 'tencent') {
        result = await this.sendWithTencent(phone, templateCode, templateParams);
      } else {
        throw new Error(`不支持的短信服务商: ${this.provider}`);
      }

      const duration = Date.now() - startTime;
      logger.info(`[SMS] 短信发送成功: ${phone}, 耗时: ${duration}ms`);

      return {
        success: true,
        notificationId,
        providerMessageId: result.messageId,
        duration,
        simulated: false
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`[SMS] 短信发送失败: ${phone}, 错误: ${error.message}`);

      return {
        success: false,
        notificationId,
        errorCode: error.code || 'UNKNOWN_ERROR',
        errorMessage: error.message,
        duration
      };
    }
  }

  async sendWithAliyun(phone, templateCode, templateParams) {
    const Core = require('@alicloud/pop-core');
    
    const client = new Core({
      accessKeyId: this.config.accessKeyId,
      accessKeySecret: this.config.accessKeySecret,
      endpoint: this.config.endpoint,
      apiVersion: '2017-05-25'
    });

    const params = {
      PhoneNumbers: phone,
      SignName: this.config.signName,
      TemplateCode: templateCode,
      TemplateParam: JSON.stringify(templateParams)
    };

    const requestOption = {
      method: 'POST'
    };

    const response = await client.request('SendSms', params, requestOption);

    if (response.Code === 'OK') {
      return {
        success: true,
        messageId: response.BizId
      };
    }

    throw new Error(response.Message);
  }

  async sendWithTencent(phone, templateCode, templateParams) {
    const tencentcloud = require('tencentcloud-sdk-nodejs');
    
    const smsClient = tencentcloud.sms.v20190711.Client;
    
    const client = new smsClient({
      credential: {
      secretId: this.config.accessKeyId,
      secretKey: this.config.accessKeySecret
    },
      region: "ap-guangzhou",
      profile: {
        httpProfile: {
          endpoint: "sms.tencentcloudapi.com"
        }
      }
    });

    const params = {
      PhoneNumberSet: [`+86${phone.replace(/^86/, '')}`],
      TemplateID: templateCode,
      Sign: this.config.signName,
      TemplateParamSet: Object.values(templateParams)
    };

    const response = await client.SendSms(params);

    if (response.SendStatusSet && response.SendStatusSet[0].Code === 'Ok') {
      return {
        success: true,
        messageId: response.SendStatusSet[0].SerialNo
      };
    }

    throw new Error(response.SendStatusSet ? response.SendStatusSet[0].Message : '发送失败');
  }

  async sendBatchSms(phones, templateCode, templateParamsList) {
    const results = [];
    
    for (let i = 0; i < phones.length; i++) {
      const phone = phones[i];
      const params = templateParamsList ? templateParamsList[i] || templateParams;
      
      const result = await this.sendSms(phone, templateCode, params);
      results.push(result);
    }
    
    return results;
  }

  async sendAppointmentSuccess(phone, params) {
    const templateCode = config.sms.templateCode || 'SMS_001';
    const templateParams = {
      patientName: params.patientName || '',
      doctorName: params.doctorName || '',
      department: params.department || '',
      date: params.date || '',
      time: params.time || ''
    };

    return this.sendSms(phone, templateCode, templateParams);
  }

  async sendDayBeforeReminder(phone, params) {
    const templateParams = {
      doctorName: params.doctorName || '',
      department: params.department || '',
      date: params.date || '',
      time: params.time || ''
    };

    return this.sendSms(phone, 'SMS_DAY_BEFORE', templateParams);
  }

  async sendHourBeforeReminder(phone, params) {
    const templateParams = {
      doctorName: params.doctorName || '',
      department: params.department || '',
      time: params.time || ''
    };

    return this.sendSms(phone, 'SMS_HOUR_BEFORE', templateParams);
  }

  async sendCancellationNotice(phone, params) {
    const templateParams = {
      doctorName: params.doctorName || '',
      date: params.date || '',
      time: params.time || '',
      cancelReason: params.cancelReason || '用户主动取消'
    };

    return this.sendSms(phone, 'SMS_CANCEL', templateParams);
  }
}

module.exports = new EnhancedSmsService();
