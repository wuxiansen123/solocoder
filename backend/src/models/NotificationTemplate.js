const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const NotificationTemplate = sequelize.define('NotificationTemplate', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  type: {
    type: DataTypes.ENUM('sms', 'push', 'email', 'in_app'),
    allowNull: false
  },
  triggerEvent: {
    type: DataTypes.ENUM(
      'appointment_success',
      'day_before',
      'hour_before',
      'appointment_cancelled',
      'appointment_completed',
      'custom'
    ),
    allowNull: false,
    field: 'trigger_event'
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: true
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  language: {
    type: DataTypes.STRING(10),
    allowNull: false,
    defaultValue: 'zh-CN'
  },
  variables: {
    type: DataTypes.JSON,
    allowNull: true,
    get() {
      const raw = this.getDataValue('variables');
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw);
        } catch {
          return [];
        }
      }
      return raw || [];
    },
    set(value) {
      this.setDataValue('variables', value);
    }
  },
  externalTemplateCode: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'external_template_code'
  },
  channelConfig: {
    type: DataTypes.JSON,
    allowNull: true,
    field: 'channel_config',
    get() {
      const raw = this.getDataValue('channelConfig');
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw);
        } catch {
          return {};
        }
      }
      return raw || {};
    },
    set(value) {
      this.setDataValue('channelConfig', value);
    }
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'is_active'
  },
  priority: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  createdBy: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'created_by'
  }
}, {
  tableName: 'notification_templates',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['code']
    },
    {
      fields: ['type']
    },
    {
      fields: ['trigger_event']
    },
    {
      fields: ['is_active']
    }
  ]
});

module.exports = NotificationTemplate;
