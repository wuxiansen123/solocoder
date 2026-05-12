const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Patient = require('./Patient');
const Schedule = require('./Schedule');

const Appointment = sequelize.define('Appointment', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  patientId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'patient_id'
  },
  scheduleId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'schedule_id'
  },
  appointmentDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'appointment_date'
  },
  appointmentTime: {
    type: DataTypes.TIME,
    allowNull: false,
    field: 'appointment_time'
  },
  slotNumber: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'slot_number'
  },
  status: {
    type: DataTypes.ENUM('pending', 'confirmed', 'cancelled', 'completed', 'no_show'),
    allowNull: false,
    defaultValue: 'pending'
  },
  symptoms: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  remark: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  reminderSent: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'reminder_sent'
  },
  appointmentSuccessNotified: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'appointment_success_notified'
  },
  dayBeforeReminderSent: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'day_before_reminder_sent'
  },
  hourBeforeReminderSent: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'hour_before_reminder_sent'
  },
  customReminderMinutes: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'custom_reminder_minutes',
    comment: '用户自定义的提醒时间（分钟）'
  }
}, {
  tableName: 'appointments',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['schedule_id', 'slot_number']
    }
  ]
});

Appointment.belongsTo(Patient, { foreignKey: 'patientId', as: 'patient' });
Appointment.belongsTo(Schedule, { foreignKey: 'scheduleId', as: 'schedule' });
Patient.hasMany(Appointment, { foreignKey: 'patientId', as: 'appointments' });
Schedule.hasMany(Appointment, { foreignKey: 'scheduleId', as: 'appointments' });

module.exports = Appointment;
