import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import User from './User';
import App from './App';
import Environment from './Environment';

class AuditLog extends Model {
  public id!: string;
  public operator_id!: string | null;
  public operation_type!: string;
  public app_id!: string | null;
  public env_id!: string | null;
  public operation_details!: any;
  public ip_address!: string | null;
  public user_agent!: string | null;
  public readonly created_at!: Date;
}

AuditLog.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    operator_id: {
      type: DataTypes.UUID,
      references: {
        model: 'users',
        key: 'id',
      },
      allowNull: true,
    },
    operation_type: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    app_id: {
      type: DataTypes.UUID,
      references: {
        model: 'apps',
        key: 'id',
      },
      allowNull: true,
    },
    env_id: {
      type: DataTypes.UUID,
      references: {
        model: 'environments',
        key: 'id',
      },
      allowNull: true,
    },
    operation_details: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    ip_address: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'audit_logs',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
  }
);

AuditLog.belongsTo(User, { foreignKey: 'operator_id', as: 'operator' });
AuditLog.belongsTo(App, { foreignKey: 'app_id' });
AuditLog.belongsTo(Environment, { foreignKey: 'env_id' });

export default AuditLog;
