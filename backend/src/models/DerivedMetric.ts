import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AlertConfig {
  enabled: boolean;
  upperBound?: number;
  lowerBound?: number;
  percentageChange?: number;
}

interface DerivedMetricAttributes {
  id: string;
  name: string;
  display_name: string;
  description?: string;
  formula: string;
  dependencies: string[];
  unit: string;
  type: string;
  alert_config: AlertConfig;
  creator_id?: string;
  created_at: Date;
  updated_at: Date;
}

interface DerivedMetricCreationAttributes extends Optional<DerivedMetricAttributes, 'id' | 'dependencies' | 'unit' | 'type' | 'alert_config' | 'created_at' | 'updated_at'> {}

class DerivedMetric extends Model<DerivedMetricAttributes, DerivedMetricCreationAttributes> implements DerivedMetricAttributes {
  public id!: string;
  public name!: string;
  public display_name!: string;
  public description?: string;
  public formula!: string;
  public dependencies!: string[];
  public unit!: string;
  public type!: string;
  public alert_config!: AlertConfig;
  public creator_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

DerivedMetric.init(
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
    display_name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    formula: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    dependencies: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      defaultValue: [],
    },
    unit: {
      type: DataTypes.STRING(32),
      defaultValue: '',
    },
    type: {
      type: DataTypes.STRING(16),
      defaultValue: 'ratio',
    },
    alert_config: {
      type: DataTypes.JSONB,
      defaultValue: {},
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
    tableName: 'derived_metrics',
    timestamps: true,
    underscored: true,
  }
);

export default DerivedMetric;
