const { expect } = require('chai');
const sinon = require('sinon');

const {
  NotificationTemplate, NotificationRecord, NotificationSetting,
  UserDevice, Appointment, Patient, User, Schedule, Doctor, Department
} = require('../src/models');

const notificationService = require('../src/services/notificationService');
const queueService = require('../src/services/notificationQueueService');
const smsService = require('../src/services/enhancedSmsService');
const pushService = require('../src/services/pushService');
const reminderScheduler = require('../src/services/reminderScheduler');

describe('Notification Module Tests', () => {
  describe('Notification Service', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('renderTemplate', () => {
      it('should render template with variables', async () => {
        const template = {
          content: '您好 {{patientName}}，您已预约 {{doctorName}} 医生'
        };
        const variables = {
          patientName: '张三',
          doctorName: '李医生'
        };

        const result = await notificationService.renderTemplate(template, variables);
        
        expect(result).to.equal('您好 张三，您已预约 李医生 医生');
      });

      it('should replace empty variables with empty string', async () => {
        const template = {
          content: '您好 {{name}}'
        };
        const variables = {};

        const result = await notificationService.renderTemplate(template, variables);
        
        expect(result).to.equal('您好 ');
      });
    });

    describe('getTemplate', () => {
      it('should get template by type and channel', async () => {
        const mockTemplate = {
          id: 1,
          type: 'sms',
          triggerEvent: 'appointment_success',
          isActive: true
        };

        sandbox.stub(NotificationTemplate, 'findOne').resolves(mockTemplate);

        const result = await notificationService.getTemplate('appointment_success', 'sms');
        
        expect(result).to.deep.equal(mockTemplate);
      });

      it('should return null if template not found', async () => {
        sandbox.stub(NotificationTemplate, 'findOne').resolves(null);

        const result = await notificationService.getTemplate('unknown_type', 'sms');
        
        expect(result).to.be.null;
      });
    });

    describe('getUserSettings', () => {
      it('should return default settings if no user settings found', async () => {
        sandbox.stub(NotificationSetting, 'findAll').resolves([]);

        const result = await notificationService.getUserSettings(1, 'appointment_success');
        
        expect(result.isEnabled).to.be.true;
        expect(result.channelSms).to.be.true;
        expect(result.channelPush).to.be.true;
      });

      it('should return user specific settings', async () => {
        const mockSettings = [
          {
            notificationType: 'appointment_success',
            channelSms: false,
            channelPush: true,
            channelEmail: false,
            channelInApp: true,
            isEnabled: true,
            toJSON: () => ({
              notificationType: 'appointment_success',
              channelSms: false,
              channelPush: true,
              channelEmail: false,
              channelInApp: true,
              isEnabled: true
            })
          }
        ];

        sandbox.stub(NotificationSetting, 'findAll').resolves(mockSettings);

        const result = await notificationService.getUserSettings(1, 'appointment_success');
        
        expect(result.channelSms).to.be.false;
        expect(result.channelPush).to.be.true;
      });
    });

    describe('getUserChannels', () => {
      it('should return enabled channels', async () => {
        sandbox.stub(notificationService, 'getUserSettings').resolves({
          isEnabled: true,
          channelSms: true,
          channelPush: true,
          channelEmail: false,
          channelInApp: true
        });

        const result = await notificationService.getUserChannels(1, 'appointment_success');
        
        expect(result).to.deep.equal(['sms', 'push', 'in_app']);
      });

      it('should return empty array if notifications disabled', async () => {
        sandbox.stub(notificationService, 'getUserSettings').resolves({
          isEnabled: false,
          channelSms: true,
          channelPush: true
        });

        const result = await notificationService.getUserChannels(1, 'appointment_success');
        
        expect(result).to.be.an('array').that.is.empty;
      });
    });

    describe('recordOpen and recordClick', () => {
      it('should increment open count', async () => {
        const incrementStub = sandbox.stub(NotificationRecord, 'increment').resolves();

        await notificationService.recordOpen(1);
        
        expect(incrementStub.calledOnce).to.be.true;
        expect(incrementStub.calledWith('openCount')).to.be.true;
      });

      it('should increment click count', async () => {
        const incrementStub = sandbox.stub(NotificationRecord, 'increment').resolves();

        await notificationService.recordClick(1);
        
        expect(incrementStub.calledOnce).to.be.true;
        expect(incrementStub.calledWith('clickCount')).to.be.true;
      });
    });

    describe('updateUserSettings', () => {
      it('should create new settings if not exist', async () => {
        const mockSetting = {
          isNewRecord: true
        };

        sandbox.stub(NotificationSetting, 'findOrCreate').resolves([mockSetting, true]);

        const result = await notificationService.updateUserSettings(1, 'appointment_success', {
          channelSms: false
        });
        
        expect(result).to.deep.equal(mockSetting);
      });

      it('should update existing settings', async () => {
        const mockSetting = {
          isNewRecord: false,
          update: sandbox.stub().resolves()
        };

        sandbox.stub(NotificationSetting, 'findOrCreate').resolves([mockSetting, false]);

        await notificationService.updateUserSettings(1, 'appointment_success', {
          channelSms: false
        });
        
        expect(mockSetting.update.calledOnce).to.be.true;
      });
    });
  });

  describe('Queue Service', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('enqueueNotification', () => {
      it('should enqueue notification successfully', async () => {
        const mockClient = {
          lPush: sandbox.stub().resolves(1),
          lLen: sandbox.stub().resolves(5)
        };

        sandbox.stub(require('../src/config/redis'), 'client').value(mockClient);

        const result = await queueService.enqueueNotification({
          type: 'appointment_success',
          channel: 'sms',
          userId: 1
        });
        
        expect(result.success).to.be.true;
        expect(result.jobId).to.exist;
      });
    });

    describe('enqueueBulkNotifications', () => {
      it('should enqueue multiple notifications', async () => {
        const mockPipeline = {
          lPush: sandbox.stub().returnsThis(),
          exec: sandbox.stub().resolves()
        };
        const mockClient = {
          multi: sandbox.stub().returns(mockPipeline)
        };

        sandbox.stub(require('../src/config/redis'), 'client').value(mockClient);

        const result = await queueService.enqueueBulkNotifications([
          { type: 'appointment_success', channel: 'sms', userId: 1 },
          { type: 'day_before', channel: 'sms', userId: 2 }
        ]);
        
        expect(result.success).to.be.true;
        expect(result.count).to.equal(2);
      });
    });

    describe('updateRecordStatus', () => {
      it('should update record status to sent', async () => {
        const updateStub = sandbox.stub(NotificationRecord, 'update').resolves();

        await queueService.updateRecordStatus(1, 'sent');
        
        expect(updateStub.calledOnce).to.be.true;
      });

      it('should update record status to failed', async () => {
        const updateStub = sandbox.stub(NotificationRecord, 'update').resolves();

        await queueService.updateRecordStatus(1, 'failed', {
          errorMessage: 'test error'
        });
        
        expect(updateStub.calledOnce).to.be.true;
      });
    });
  });

  describe('Enhanced SMS Service', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('sendSms in development', () => {
      it('should simulate sending in development mode', async () => {
        const config = require('../src/config');
        const originalEnv = config.app.env;
        config.app.env = 'development';

        const result = await smsService.sendSms('13800138000', 'SMS_TEST', { code: '123456' });

        config.app.env = originalEnv;
        
        expect(result.success).to.be.true;
        expect(result.simulated).to.be.true;
      });
    });

    describe('sendAppointmentSuccess', () => {
      it('should send appointment success SMS', async () => {
        const sendSmsStub = sandbox.stub(smsService, 'sendSms').resolves({ success: true });

        await smsService.sendAppointmentSuccess('13800138000', {
          patientName: '张三',
          doctorName: '李医生',
          department: '内科',
          date: '2024-01-15',
          time: '09:00'
        });
        
        expect(sendSmsStub.calledOnce).to.be.true;
      });
    });

    describe('sendDayBeforeReminder', () => {
      it('should send day before reminder SMS', async () => {
        const sendSmsStub = sandbox.stub(smsService, 'sendSms').resolves({ success: true });

        await smsService.sendDayBeforeReminder('13800138000', {
          doctorName: '李医生',
          department: '内科',
          date: '2024-01-15',
          time: '09:00'
        });
        
        expect(sendSmsStub.calledOnce).to.be.true;
      });
    });

    describe('sendHourBeforeReminder', () => {
      it('should send hour before reminder SMS', async () => {
        const sendSmsStub = sandbox.stub(smsService, 'sendSms').resolves({ success: true });

        await smsService.sendHourBeforeReminder('13800138000', {
          doctorName: '李医生',
          department: '内科',
          time: '09:00'
        });
        
        expect(sendSmsStub.calledOnce).to.be.true;
      });
    });

    describe('sendCancellationNotice', () => {
      it('should send cancellation notice SMS', async () => {
        const sendSmsStub = sandbox.stub(smsService, 'sendSms').resolves({ success: true });

        await smsService.sendCancellationNotice('13800138000', {
          doctorName: '李医生',
          date: '2024-01-15',
          time: '09:00',
          cancelReason: '用户主动取消'
        });
        
        expect(sendSmsStub.calledOnce).to.be.true;
      });
    });
  });

  describe('Push Service', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('sendPush in development', () => {
      it('should simulate sending in development mode', async () => {
        const config = require('../src/config');
        const originalEnv = config.app.env;
        config.app.env = 'development';

        sandbox.stub(UserDevice, 'findAll').resolves([
          { pushToken: 'test_token', pushProvider: 'jpush' }
        ]);

        const result = await pushService.sendPush(1, '测试标题', '测试内容');

        config.app.env = originalEnv;
        
        expect(result.success).to.be.true;
        expect(result.simulated).to.be.true;
      });
    });

    describe('registerDevice', () => {
      it('should register new device', async () => {
        const mockDevice = { id: 1, toJSON: () => ({ id: 1 }) };

        sandbox.stub(UserDevice, 'findOrCreate').resolves([mockDevice, true]);

        const result = await pushService.registerDevice(1, {
          deviceId: 'device_123',
          deviceType: 'ios',
          pushToken: 'token_123'
        });
        
        expect(result.success).to.be.true;
      });

      it('should update existing device', async () => {
        const mockDevice = {
          update: sandbox.stub().resolves(),
          toJSON: () => ({ id: 1 })
        };

        sandbox.stub(UserDevice, 'findOrCreate').resolves([mockDevice, false]);

        const result = await pushService.registerDevice(1, {
          deviceId: 'device_123',
          deviceType: 'ios',
          pushToken: 'new_token_123'
        });
        
        expect(result.success).to.be.true;
        expect(mockDevice.update.calledOnce).to.be.true;
      });
    });

    describe('unregisterDevice', () => {
      it('should unregister device', async () => {
        const mockDevice = {
          update: sandbox.stub().resolves()
        };

        sandbox.stub(UserDevice, 'findOne').resolves(mockDevice);

        const result = await pushService.unregisterDevice('device_123');
        
        expect(result.success).to.be.true;
        expect(mockDevice.update.calledWith({ isActive: false })).to.be.true;
      });
    });
  });

  describe('Reminder Scheduler', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('triggerManualReminder', () => {
      it('should trigger manual reminder for day before', async () => {
        const mockAppointment = { id: 1 };
        
        sandbox.stub(Appointment, 'findByPk').resolves(mockAppointment);
        sandbox.stub(notificationService, 'sendDayBeforeReminder').resolves({ success: true });

        const result = await reminderScheduler.triggerManualReminder(1, 'day_before');
        
        expect(result).to.exist;
      });

      it('should throw error if appointment not found', async () => {
        sandbox.stub(Appointment, 'findByPk').resolves(null);

        try {
          await reminderScheduler.triggerManualReminder(999, 'day_before');
          expect.fail('Should have thrown an error');
        } catch (error) {
          expect(error.message).to.include('预约不存在');
        }
      });

      it('should throw error for invalid reminder type', async () => {
        sandbox.stub(Appointment, 'findByPk').resolves({ id: 1 });

        try {
          await reminderScheduler.triggerManualReminder(1, 'invalid_type');
          expect.fail('Should have thrown an error');
        } catch (error) {
          expect(error.message).to.include('不支持的提醒类型');
        }
      });
    });

    describe('triggerBatchReminders', () => {
      it('should trigger batch reminders', async () => {
        const mockAppointments = [
          { id: 1 },
          { id: 2 },
          { id: 3 }
        ];

        sandbox.stub(Appointment, 'findAll').resolves(mockAppointments);
        sandbox.stub(notificationService, 'sendDayBeforeReminder').resolves({ success: true });

        const result = await reminderScheduler.triggerBatchReminders('day_before', '2024-01-01', '2024-01-31');
        
        expect(result.total).to.equal(3);
        expect(result.successCount).to.equal(3);
      });
    });
  });

  describe('Notification Stats', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('getNotificationStats', () => {
      it('should calculate notification statistics', async () => {
        sandbox.stub(NotificationRecord, 'count')
          .onFirstCall().resolves(100)
          .onSecondCall().resolves(95)
          .onThirdCall().resolves(3)
          .onCall(3).resolves(60)
          .onCall(4).resolves(30);
        
        sandbox.stub(NotificationRecord, 'sum').resolves({ count: 60, sum: 80 });

        const result = await notificationService.getNotificationStats(
          new Date('2024-01-01'),
          new Date('2024-01-31')
        );
        
        expect(result.total).to.equal(100);
        expect(result.sent).to.equal(95);
        expect(result.failed).to.equal(3);
        expect(result.deliveryRate).to.equal('95.00');
      });
    });
  });
});
