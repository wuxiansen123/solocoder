const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const StatisticsDoctorAppointment = sequelize.define('StatisticsDoctorAppointment', {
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
  doctorId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'doctor_id'
  },
  doctorName: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'doctor_name'
  },
  departmentId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'department_id'
  },
  departmentName: {
    type: DataTypes.STRING(100),
    allowNull: true,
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
  },
  workHours: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    defaultValue: 0,
    field: 'work_hours'
  }
}, {
  tableName: 'statistics_doctor_appointments',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['stat_date', 'doctor_id']
    },
    {
      fields: ['stat_date']
    },
    {
      fields: ['doctor_id']
    }
  ]
});

module.exports = StatisticsDoctorAppointment;
