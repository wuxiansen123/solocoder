const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');

const ReportGenerationLog = sequelize.define('ReportGenerationLog', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  reportType: {
    type: DataTypes.ENUM('daily', 'weekly', 'monthly', 'custom'),
    allowNull: false,
    field: 'report_type'
  },
  reportName: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'report_name'
  },
  startDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    field: 'start_date'
  },
  endDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    field: 'end_date'
  },
  filePath: {
    type: DataTypes.STRING(500),
    allowNull: true,
    field: 'file_path'
  },
  fileSize: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'file_size'
  },
  status: {
    type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
    allowNull: false,
    defaultValue: 'pending'
  },
  generatedBy: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
    field: 'generated_by'
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'error_message'
  },
  completedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'completed_at'
  }
}, {
  tableName: 'report_generation_logs',
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: false,
  indexes: [
    {
      fields: ['report_type']
    },
    {
      fields: ['status']
    },
    {
      fields: ['created_at']
    },
    {
      fields: ['generated_by']
    }
  ]
});

ReportGenerationLog.belongsTo(User, {
  foreignKey: 'generatedBy',
  as: 'generatedByUser'
});

User.hasMany(ReportGenerationLog, {
  foreignKey: 'generatedBy',
  as: 'reports'
});

module.exports = ReportGenerationLog;
