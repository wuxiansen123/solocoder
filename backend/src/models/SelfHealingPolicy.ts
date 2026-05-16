import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class SelfHealingPolicy extends Model {
  public id!: string;
  public app_id!: string;
  public env_id!: string;
  public strategy!: 'auto' | 'approval' | 'ignore';
  public drift_types!: string[];
  public max_attempts!: number;
  public cooldown_minutes!: number;
  public enabled!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

SelfHealingPolicy.init({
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
  strategy: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'manual',
    validate: {
      isIn: [['auto', 'approval', 'ignore']],
    },
  },
  drift_types: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: ['value', 'extra', 'missing'],
  },
  max_attempts: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 3,
  },
  cooldown_minutes: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 60,
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
}, {
  sequelize,
  modelName: 'SelfHealingPolicy',
  tableName: 'self_healing_policies',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      unique: true,
      fields: ['app_id', 'env_id'],
    },
  ],
});

export default SelfHealingPolicy;
