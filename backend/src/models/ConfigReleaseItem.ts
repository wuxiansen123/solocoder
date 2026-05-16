import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ConfigReleaseItem extends Model {
  public id!: string;
  public release_id!: string;
  public config_key!: string;
  public old_value?: string;
  public new_value?: string;
  public operation_type!: 'add' | 'update' | 'delete';
  public value_type?: string;
  public is_sensitive!: boolean;
  public readonly created_at!: Date;
}

ConfigReleaseItem.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  release_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'config_releases',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  config_key: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  old_value: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  new_value: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  operation_type: {
    type: DataTypes.STRING(10),
    allowNull: false,
    validate: {
      isIn: [['add', 'update', 'delete']],
    },
  },
  value_type: {
    type: DataTypes.STRING(20),
    allowNull: true,
  },
  is_sensitive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
}, {
  sequelize,
  modelName: 'ConfigReleaseItem',
  tableName: 'config_release_items',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default ConfigReleaseItem;