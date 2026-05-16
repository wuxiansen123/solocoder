import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class SecretRotationPolicy extends Model {
  public id!: string;
  public app_id!: string;
  public config_key!: string;
  public rotation_period_days!: number;
  public last_rotation_time?: Date;
  public next_rotation_time?: Date;
  public rotation_strategy!: 'auto' | 'manual';
  public keep_old_versions!: number;
  public enabled!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

SecretRotationPolicy.init({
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
  config_key: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  rotation_period_days: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 90,
  },
  last_rotation_time: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  next_rotation_time: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  rotation_strategy: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'auto',
    validate: {
      isIn: [['auto', 'manual']],
    },
  },
  keep_old_versions: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 5,
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
}, {
  sequelize,
  modelName: 'SecretRotationPolicy',
  tableName: 'secret_rotation_policies',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      unique: true,
      fields: ['app_id', 'config_key'],
    },
  ],
});

export default SecretRotationPolicy;
