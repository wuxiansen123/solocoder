const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const StatisticsTimeSlot = sequelize.define('StatisticsTimeSlot', {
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
  hour: {
    type: DataTypes.TINYINT.UNSIGNED,
    allowNull: false
  },
  count: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0
  }
}, {
  tableName: 'statistics_time_slots',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['stat_date', 'hour']
    },
    {
      fields: ['stat_date']
    }
  ]
});

module.exports = StatisticsTimeSlot;
