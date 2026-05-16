import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ConfigTemplate extends Model {
  public id!: string;
  public name!: string;
  public description?: string;
  public app_type!: string;
  public config_items!: any[];
  public version!: string;
  public status!: 'draft' | 'published' | 'deprecated';
  public created_by_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ConfigTemplate.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  app_type: {
    type: DataTypes.STRING(50),
    allowNull: false,
  },
  config_items: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
  },
  version: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: '1.0.0',
  },
  status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'draft',
    validate: {
      isIn: [['draft', 'published', 'deprecated']],
    },
  },
  created_by_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
  },
}, {
  sequelize,
  modelName: 'ConfigTemplate',
  tableName: 'config_templates',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

export default ConfigTemplate;
