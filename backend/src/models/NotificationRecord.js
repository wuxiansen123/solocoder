const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');
const Appointment = require('./Appointment');
const NotificationTemplate = require('./NotificationTemplate');

const NotificationRecord = sequelize.define('NotificationRecord', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  notificationId: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    field: 'notification_id'
  },
  templateId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'template_id'
  },
  templateCode: {
    type: DataTypes.STRING(50),
    allowNull: true,
    field: 'template_code'
  },
  userId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'user_id'
  },
  appointmentId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'appointment_id'
  },
  type: {
    type: DataTypes.ENUM('sms', 'push', 'email', 'in_app'),
    allowNull: false
  },
  channel: {
    type: DataTypes.ENUM('sms', 'push_apns', 'push_fcm', 'push_jpush', 'email', 'in_app'),
    allowNull: false
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: true
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  recipient: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('pending', 'sending', 'sent', 'delivered', 'failed', 'cancelled'),
    allowNull: false,
    defaultValue: 'pending'
  },
  errorCode: {
    type: DataTypes.STRING(50),
    allowNull: true,
    field: 'error_code'
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'error_message'
  },
  providerMessageId: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'provider_message_id'
  },
  sentAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'sent_at'
  },
  deliveredAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'delivered_at'
  },
  openedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'opned_at'
  },
  clickedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'clicked_at'
  },
  openCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'open_count'
  },
  clickCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'click_count'
  },
  retryCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'retry_count'
  }
}, {
  tableName: 'notification_records',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['notification_id']
    },
    {
      fields: ['user_id']
    },
    {
      fields: ['appointment_id']
    },
    {
      fields: ['template_id']
    },
    {
      fields: ['type']
    },
    {
      fields: ['status']
    },
    {
      fields: ['created_at']
    },
    {
      fields: ['sent_at']
    },
    {
      fields: ['status', 'created_at']
    },
    {
      fields: ['user_id', 'status']
    }
  ]
});

NotificationRecord.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

NotificationRecord.belongsTo(Appointment, {
  foreignKey: 'appointmentId',
  as: 'appointment'
});

NotificationRecord.belongsTo(NotificationTemplate, {
  foreignKey: 'templateId',
  as: 'template'
});

User.hasMany(NotificationRecord, {
  foreignKey: 'userId',
  as: 'notifications'
});

Appointment.hasMany(NotificationRecord, {
  foreignKey: 'appointmentId',
  as: 'notifications'
});

NotificationTemplate.hasMany(NotificationRecord, {
  foreignKey: 'templateId',
  as: 'records'
});

module.exports = NotificationRecord;
