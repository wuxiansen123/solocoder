const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Doctor = require('./Doctor');
const Department = require('./Department');

const Schedule = sequelize.define('Schedule', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  doctorId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'doctor_id'
  },
  departmentId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'department_id'
  },
  scheduleDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'schedule_date'
  },
  startTime: {
    type: DataTypes.TIME,
    allowNull: false,
    field: 'start_time'
  },
  endTime: {
    type: DataTypes.TIME,
    allowNull: false,
    field: 'end_time'
  },
  maxSlots: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 20,
    field: 'max_slots'
  },
  availableSlots: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 20,
    field: 'available_slots'
  },
  slotInterval: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 15,
    field: 'slot_interval'
  },
  status: {
    type: DataTypes.ENUM('active', 'cancelled'),
    allowNull: false,
    defaultValue: 'active'
  }
}, {
  tableName: 'schedules',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['doctor_id', 'schedule_date', 'start_time']
    }
  ]
});

Schedule.belongsTo(Doctor, { foreignKey: 'doctorId', as: 'doctor' });
Schedule.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
Doctor.hasMany(Schedule, { foreignKey: 'doctorId', as: 'schedules' });
Department.hasMany(Schedule, { foreignKey: 'departmentId', as: 'schedules' });

module.exports = Schedule;
