const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');
const Department = require('./Department');

const Doctor = sequelize.define('Doctor', {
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
  departmentId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'department_id'
  },
  title: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  specialty: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  introduction: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  consultationFee: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00,
    field: 'consultation_fee'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'is_active'
  }
}, {
  tableName: 'doctors',
  timestamps: true
});

Doctor.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Doctor.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
User.hasOne(Doctor, { foreignKey: 'userId', as: 'doctor' });
Department.hasMany(Doctor, { foreignKey: 'departmentId', as: 'doctors' });

module.exports = Doctor;
