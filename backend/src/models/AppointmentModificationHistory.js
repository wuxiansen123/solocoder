const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Appointment = require('./Appointment');

const AppointmentModificationHistory = sequelize.define('AppointmentModificationHistory', {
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
  operatorId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'operator_id'
  },
  operatorRole: {
    type: DataTypes.ENUM('patient', 'doctor', 'admin'),
    allowNull: false,
    field: 'operator_role'
  },
  fieldChanged: {
    type: DataTypes.STRING(50),
    allowNull: false,
    field: 'field_changed'
  },
  oldValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'old_value',
    get() {
      const rawValue = this.getDataValue('oldValue');
      if (rawValue === null || rawValue === undefined) return null;
      try {
        return JSON.parse(rawValue);
      } catch {
        return rawValue;
      }
    },
    set(value) {
      if (value === null || value === undefined) {
        this.setDataValue('oldValue', null);
      } else {
        this.setDataValue('oldValue', typeof value === 'string' ? value : JSON.stringify(value));
      }
    }
  },
  newValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'new_value',
    get() {
      const rawValue = this.getDataValue('newValue');
      if (rawValue === null || rawValue === undefined) return null;
      try {
        return JSON.parse(rawValue);
      } catch {
        return rawValue;
      }
    },
    set(value) {
      if (value === null || value === undefined) {
        this.setDataValue('newValue', null);
      } else {
        this.setDataValue('newValue', typeof value === 'string' ? value : JSON.stringify(value));
      }
    }
  },
  reason: {
    type: DataTypes.STRING(500),
    allowNull: true
  }
}, {
  tableName: 'appointment_modification_history',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      fields: ['appointment_id']
    },
    {
      fields: ['operator_id']
    }
  ]
});

AppointmentModificationHistory.belongsTo(Appointment, {
  foreignKey: 'appointmentId',
  as: 'appointment'
});

Appointment.hasMany(AppointmentModificationHistory, {
  foreignKey: 'appointmentId',
  as: 'modificationHistory'
});

module.exports = AppointmentModificationHistory;
