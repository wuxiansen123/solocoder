import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ConfigBaselineSnapshot extends Model {
  public id!: string;
  public app_id!: string;
  public env_id!: string;
  public baseline_version!: string;
  public from_version!: string;
  public to_version!: string;
  public config_snapshot!: any;
  public snapshot_size!: number;
  public is_compressed!: boolean;
  public compressed_data?: Buffer;
  public readonly created_at!: Date;
}

ConfigBaselineSnapshot.init({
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
  baseline_version: {
    type: DataTypes.STRING(50),
    allowNull: false,
  },
  from_version: {
    type: DataTypes.STRING(50),
    allowNull: false,
  },
  to_version: {
    type: DataTypes.STRING(50),
    allowNull: false,
  },
  config_snapshot: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  snapshot_size: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  is_compressed: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  compressed_data: {
    type: DataTypes.BLOB,
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'ConfigBaselineSnapshot',
  tableName: 'config_baseline_snapshots',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['app_id', 'env_id', 'baseline_version'],
    },
  ],
});

export default ConfigBaselineSnapshot;