const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const StatisticsDepartmentAppointment = sequelize.define('StatisticsDepartmentAppointment', {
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
  departmentId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'department_id'
  },
  departmentName: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'department_name'
  },
  totalCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'total_count'
  },
  pendingCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'pending_count'
  },
  confirmedCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'confirmed_count'
  },
  cancelledCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'cancelled_count'
  },
  completedCount: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 0,
    field: 'completed_count'
  }
}, {
  tableName: 'statistics_department_appointments',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['stat_date', 'department_id']
    },
    {
      fields: ['stat_date']
    },
    {
      fields: ['department_id']
    }
  ]
});

module.exports = StatisticsDepartmentAppointment;
