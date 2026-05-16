import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ComplianceReport extends Model {
  public id!: string;
  public app_id!: string;
  public env_id!: string;
  public template_id?: string;
  public compliance_rate!: number;
  public non_compliant_items!: any[];
  public scan_time!: Date;
  public readonly created_at!: Date;
}

ComplianceReport.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  app_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'apps',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  env_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'environments',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  template_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'config_templates',
      key: 'id',
    },
  },
  compliance_rate: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
  },
  non_compliant_items: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
  },
  scan_time: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  sequelize,
  modelName: 'ComplianceReport',
  tableName: 'compliance_reports',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default ComplianceReport;
