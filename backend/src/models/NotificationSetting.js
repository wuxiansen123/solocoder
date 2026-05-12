const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');

const NotificationSetting = sequelize.define('NotificationSetting', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'user_id'
  },
  notificationType: {
    type: DataTypes.ENUM(
      'appointment_success',
      'day_before',
      'hour_before',
      'appointment_cancelled',
      'appointment_completed',
      'system'
    ),
    allowNull: false,
    field: 'notification_type'
  },
  channelSms: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'channel_sms'
  },
  channelPush: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'channel_push'
  },
  channelEmail: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'channel_email'
  },
  channelInApp: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'channel_in_app'
  },
  customTime: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'custom_time',
    comment: '自定义提醒时间（分钟），如1440=提前1天，60=提前1小时'
  },
  frequency: {
    type: DataTypes.ENUM('once', 'multiple'),
    allowNull: false,
    defaultValue: 'once'
  },
  isEnabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'is_enabled'
  }
}, {
  tableName: 'notification_settings',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['user_id', 'notification_type']
    },
    {
      fields: ['user_id']
    },
    {
      fields: ['notification_type']
    }
  ]
});

NotificationSetting.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

User.hasMany(NotificationSetting, {
  foreignKey: 'userId',
  as: 'notificationSettings'
});

module.exports = NotificationSetting;
