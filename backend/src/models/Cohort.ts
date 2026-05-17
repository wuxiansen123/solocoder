import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CohortRuleCondition {
  field: string;
  operator: string;
  value: any;
}

interface CohortRule {
  type: 'event' | 'user_property';
  conditions: CohortRuleCondition[];
}

interface CohortAttributes {
  id: string;
  name: string;
  description?: string;
  rules: CohortRule[];
  estimated_count: number;
  status: string;
  auto_refresh: boolean;
  refresh_interval_hours: number;
  last_calculation_error?: string;
  last_successful_calculation?: Date;
  creator_id?: string;
  created_at: Date;
  updated_at: Date;
}

interface CohortCreationAttributes extends Optional<CohortAttributes, 'id' | 'rules' | 'estimated_count' | 'status' | 'auto_refresh' | 'refresh_interval_hours' | 'created_at' | 'updated_at'> {}

class Cohort extends Model<CohortAttributes, CohortCreationAttributes> implements CohortAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public rules!: CohortRule[];
  public estimated_count!: number;
  public status!: string;
  public auto_refresh!: boolean;
  public refresh_interval_hours!: number;
  public creator_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Cohort.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    rules: {
      type: DataTypes.JSONB,
      defaultValue: [],
    },
    estimated_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.STRING(16),
      defaultValue: 'draft',
    },
    auto_refresh: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    refresh_interval_hours: {
      type: DataTypes.INTEGER,
      defaultValue: 24,
    },
    last_calculation_error: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    last_successful_calculation: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    creator_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'cohorts',
    timestamps: true,
    underscored: true,
  }
);

export default Cohort;
