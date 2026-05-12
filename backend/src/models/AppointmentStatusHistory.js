const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Appointment = require('./Appointment');

const AppointmentStatusHistory = sequelize.define('AppointmentStatusHistory', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  appointmentId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'appointment_id'
  },
  oldStatus: {
    type: DataTypes.ENUM('pending', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired'),
    allowNull: true,
    field: 'old_status'
  },
  newStatus: {
    type: DataTypes.ENUM('pending', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired'),
    allowNull: false,
    field: 'new_status'
  },
  operatorId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'operator_id'
  },
  operatorRole: {
    type: DataTypes.ENUM('patient', 'doctor', 'admin', 'system'),
    allowNull: false,
    field: 'operator_role'
  },
  reason: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  remark: {
    type: DataTypes.TEXT,
    allowNull: true
  }
}, {
  tableName: 'appointment_status_history',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      fields: ['appointment_id']
    },
    {
      fields: ['new_status']
    }
  ]
});

AppointmentStatusHistory.belongsTo(Appointment, {
  foreignKey: 'appointmentId',
  as: 'appointment'
});

Appointment.hasMany(AppointmentStatusHistory, {
  foreignKey: 'appointmentId',
  as: 'statusHistory'
});

module.exports = AppointmentStatusHistory;
