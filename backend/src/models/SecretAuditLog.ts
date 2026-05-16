import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class SecretAuditLog extends Model {
  public id!: string;
  public operator_id?: string;
  public operation_type!: 'read' | 'write' | 'rotate' | 'grant_access' | 'revoke_access';
  public app_id?: string;
  public config_key?: string;
  public client_ip?: string;
  public user_agent?: string;
  public operation_details?: any;
  public success!: boolean;
  public readonly created_at!: Date;
}

SecretAuditLog.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  operator_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
  },
  operation_type: {
    type: DataTypes.STRING(50),
    allowNull: false,
    validate: {
      isIn: [['read', 'write', 'rotate', 'grant_access', 'revoke_access']],
    },
  },
  app_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'apps',
      key: 'id',
    },
  },
  config_key: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  client_ip: {
    type: DataTypes.STRING(50),
    allowNull: true,
  },
  user_agent: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  operation_details: {
    type: DataTypes.JSONB,
    allowNull: true,
    defaultValue: {},
  },
  success: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
}, {
  sequelize,
  modelName: 'SecretAuditLog',
  tableName: 'secret_audit_logs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default SecretAuditLog;
