const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');

const UserDevice = sequelize.define('UserDevice', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'user_id'
  },
  deviceId: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    field: 'device_id'
  },
  deviceType: {
    type: DataTypes.ENUM('ios', 'android', 'web'),
    allowNull: false,
    field: 'device_type'
  },
  deviceName: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'device_name'
  },
  pushToken: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'push_token'
  },
  pushProvider: {
    type: DataTypes.ENUM('apns', 'fcm', 'jpush', 'getui'),
    allowNull: true,
    field: 'push_provider'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'is_active'
  },
  lastActiveAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'last_active_at'
  }
}, {
  tableName: 'user_devices',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['device_id']
    },
    {
      fields: ['user_id']
    },
    {
      fields: ['device_type']
    },
    {
      fields: ['is_active']
    }
  ]
});

UserDevice.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

User.hasMany(UserDevice, {
  foreignKey: 'userId',
  as: 'devices'
});

module.exports = UserDevice;
