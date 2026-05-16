import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ConfigDrift extends Model {
  public id!: string;
  public app_id!: string;
  public instance_id!: string;
  public env_id!: string;
  public config_key!: string;
  public expected_value?: string;
  public actual_value?: string;
  public drift_type!: 'value' | 'extra' | 'missing';
  public detection_time!: Date;
  public status!: 'detected' | 'resolved' | 'ignored';
  public resolution_time?: Date;
  public resolved_by_id?: string;
  public self_healing_attempted!: boolean;
  public self_healing_result?: string;
  public readonly created_at!: Date;
}

ConfigDrift.init({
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
  instance_id: {
    type: DataTypes.STRING(255),
    allowNull: false,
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
  config_key: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  expected_value: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  actual_value: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  drift_type: {
    type: DataTypes.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['value', 'extra', 'missing']],
    },
  },
  detection_time: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'detected',
    validate: {
      isIn: [['detected', 'resolved', 'ignored']],
    },
  },
  resolution_time: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  resolved_by_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
  },
  self_healing_attempted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  self_healing_result: {
    type: DataTypes.STRING(20),
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'ConfigDrift',
  tableName: 'config_drifts',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default ConfigDrift;
