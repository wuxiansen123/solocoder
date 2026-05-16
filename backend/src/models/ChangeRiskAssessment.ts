import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ChangeRiskAssessment extends Model {
  public id!: string;
  public app_id!: string;
  public env_id!: string;
  public config_keys!: string[];
  public affected_apps!: any[];
  public affected_instances!: number;
  public risk_level!: 'low' | 'medium' | 'high' | 'critical';
  public risk_score?: number;
  public risk_factors!: any[];
  public requires_approval!: boolean;
  public assessed_by_id?: string;
  public assessed_at!: Date;
  public readonly created_at!: Date;
}

ChangeRiskAssessment.init({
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
  config_keys: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  affected_apps: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
  },
  affected_instances: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  risk_level: {
    type: DataTypes.STRING(10),
    allowNull: false,
    defaultValue: 'medium',
    validate: {
      isIn: [['low', 'medium', 'high', 'critical']],
    },
  },
  risk_score: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
  },
  risk_factors: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
  },
  requires_approval: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  assessed_by_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
  },
  assessed_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  sequelize,
  modelName: 'ChangeRiskAssessment',
  tableName: 'change_risk_assessments',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default ChangeRiskAssessment;
