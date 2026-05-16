import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class SecretVersion extends Model {
  public id!: string;
  public app_id!: string;
  public config_key!: string;
  public version!: number;
  public encrypted_value!: string;
  public vault_path?: string;
  public created_by_id?: string;
  public readonly created_at!: Date;
}

SecretVersion.init({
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
  version: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  encrypted_value: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  vault_path: {
    type: DataTypes.STRING(255),
    allowNull: true,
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
  modelName: 'SecretVersion',
  tableName: 'secret_versions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['app_id', 'config_key', 'version'],
    },
  ],
});

export default SecretVersion;
