const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Appointment = require('./Appointment');

const AppointmentCancellation = sequelize.define('AppointmentCancellation', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  appointmentId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    unique: true,
    field: 'appointment_id'
  },
  cancellerId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'canceller_id'
  },
  cancellerRole: {
    type: DataTypes.ENUM('patient', 'doctor', 'admin', 'system'),
    allowNull: false,
    field: 'canceller_role'
  },
  reasonCode: {
    type: DataTypes.STRING(50),
    allowNull: false,
    field: 'reason_code'
  },
  reasonDetail: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'reason_detail'
  },
  refundAmount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00,
    field: 'refund_amount'
  },
  penaltyAmount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00,
    field: 'penalty_amount'
  },
  notificationSent: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'notification_sent'
  }
}, {
  tableName: 'appointment_cancellation',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['appointment_id']
    },
    {
      fields: ['canceller_id']
    },
    {
      fields: ['reason_code']
    }
  ]
});

AppointmentCancellation.belongsTo(Appointment, {
  foreignKey: 'appointmentId',
  as: 'appointment'
});

Appointment.hasOne(AppointmentCancellation, {
  foreignKey: 'appointmentId',
  as: 'cancellation'
});

module.exports = AppointmentCancellation;
