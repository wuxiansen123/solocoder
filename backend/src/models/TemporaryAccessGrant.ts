import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class TemporaryAccessGrant extends Model {
  public id!: string;
  public app_id!: string;
  public config_key!: string;
  public granted_by_id!: string;
  public granted_to_id!: string;
  public reason!: string;
  public expires_at!: Date;
  public revoked!: boolean;
  public revoked_by_id?: string;
  public revoked_at?: Date;
  public readonly created_at!: Date;
}

TemporaryAccessGrant.init({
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
  granted_by_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id',
    },
  },
  granted_to_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id',
    },
  },
  reason: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  expires_at: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  revoked: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  revoked_by_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
  },
  revoked_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'TemporaryAccessGrant',
  tableName: 'temporary_access_grants',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default TemporaryAccessGrant;
