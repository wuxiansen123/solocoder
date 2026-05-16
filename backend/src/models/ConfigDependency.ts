import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ConfigDependency extends Model {
  public id!: string;
  public app_id!: string;
  public env_id!: string;
  public config_key!: string;
  public dependent_app_id!: string;
  public dependent_config_key?: string;
  public dependency_type!: 'hard' | 'soft' | 'reference';
  public description?: string;
  public readonly created_at!: Date;
}

ConfigDependency.init({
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
  config_key: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  dependent_app_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'apps',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  dependent_config_key: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  dependency_type: {
    type: DataTypes.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['hard', 'soft', 'reference']],
    },
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'ConfigDependency',
  tableName: 'config_dependencies',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['app_id', 'env_id', 'config_key', 'dependent_app_id', 'dependent_config_key'],
    },
  ],
});

export default ConfigDependency;
