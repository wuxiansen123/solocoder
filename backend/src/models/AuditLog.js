const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');

const AuditLog = sequelize.define('AuditLog', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  action: {
    type: DataTypes.ENUM(
      'login', 'logout', 'register', 'password_change',
      'create', 'read', 'update', 'delete',
      'export', 'import', 'config_change', 'permission_change',
      'sensitive_data_access', 'error', 'warning'
    ),
    allowNull: false
  },
  resource: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  resourceId: {
    type: DataTypes.STRING(50),
    allowNull: true,
    field: 'resource_id'
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  userId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'user_id'
  },
  ipAddress: {
    type: DataTypes.STRING(45),
    allowNull: true,
    field: 'ip_address'
  },
  userAgent: {
    type: DataTypes.STRING(500),
    allowNull: true,
    field: 'user_agent'
  },
  requestMethod: {
    type: DataTypes.STRING(10),
    allowNull: true,
    field: 'request_method'
  },
  requestUrl: {
    type: DataTypes.STRING(500),
    allowNull: true,
    field: 'request_url'
  },
  oldValue: {
    type: DataTypes.JSON,
    allowNull: true,
    field: 'old_value'
  },
  newValue: {
    type: DataTypes.JSON,
    allowNull: true,
    field: 'new_value'
  },
  success: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'error_message'
  },
  severity: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'critical'),
    allowNull: false,
    defaultValue: 'low'
  }
}, {
  tableName: 'audit_logs',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      fields: ['action']
    },
    {
      fields: ['resource']
    },
    {
      fields: ['user_id']
    },
    {
      fields: ['createdAt']
    },
    {
      fields: ['ip_address']
    },
    {
      fields: ['success']
    },
    {
      fields: ['severity']
    },
    {
      fields: ['createdAt', 'action']
    },
    {
      fields: ['user_id', 'createdAt']
    }
  ]
});

AuditLog.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

User.hasMany(AuditLog, {
  foreignKey: 'userId',
  as: 'auditLogs'
});

module.exports = AuditLog;
