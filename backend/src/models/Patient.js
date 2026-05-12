const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');

const Patient = sequelize.define('Patient', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    unique: true,
    field: 'user_id'
  },
  idCard: {
    type: DataTypes.STRING(18),
    allowNull: false,
    unique: true,
    field: 'id_card'
  },
  gender: {
    type: DataTypes.ENUM('male', 'female', 'other'),
    allowNull: false
  },
  birthday: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  address: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  emergencyContact: {
    type: DataTypes.STRING(50),
    allowNull: true,
    field: 'emergency_contact'
  },
  emergencyPhone: {
    type: DataTypes.STRING(15),
    allowNull: true,
    field: 'emergency_phone'
  },
  allergyHistory: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'allergy_history'
  },
  medicalHistory: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'medical_history'
  }
}, {
  tableName: 'patients',
  timestamps: true
});

Patient.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasOne(Patient, { foreignKey: 'userId', as: 'patient' });

module.exports = Patient;
