const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const StatisticsUserActivity = sequelize.define('StatisticsUserActivity', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  statDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'stat_date'
  },
  newUsers: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'new_users'
  },
  newPatients: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'new_patients'
  },
  newDoctors: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'new_doctors'
  },
  activeUsers: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'active_users'
  },
  activePatients: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'active_patients'
  },
  retention1d: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    defaultValue: 0,
    field: 'retention_1d'
  },
  retention7d: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    defaultValue: 0,
    field: 'retention_7d'
  },
  retention30d: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    defaultValue: 0,
    field: 'retention_30d'
  }
}, {
  tableName: 'statistics_user_activity',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['stat_date']
    },
    {
      fields: ['stat_date']
    }
  ]
});

module.exports = StatisticsUserActivity;
