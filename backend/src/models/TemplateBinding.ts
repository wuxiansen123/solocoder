import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class TemplateBinding extends Model {
  public id!: string;
  public template_id!: string;
  public app_id!: string;
  public template_version!: string;
  public sync_strategy!: 'auto' | 'manual';
  public readonly created_at!: Date;
}

TemplateBinding.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  template_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'config_templates',
      key: 'id',
    },
    onDelete: 'CASCADE',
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
  template_version: {
    type: DataTypes.STRING(20),
    allowNull: false,
  },
  sync_strategy: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'manual',
    validate: {
      isIn: [['auto', 'manual']],
    },
  },
}, {
  sequelize,
  modelName: 'TemplateBinding',
  tableName: 'template_bindings',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['template_id', 'app_id'],
    },
  ],
});

export default TemplateBinding;
