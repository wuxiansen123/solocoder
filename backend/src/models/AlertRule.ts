import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';

export type AlertMetricType = 'lag' | 'tps' | 'status';
export type AlertOperator = '>' | '>=' | '<' | '<=' | '=' | '!=';
export type NotificationType = 'email' | 'webhook';

export interface IAlertRuleAttributes {
  id?: string;
  name: string;
  metric: AlertMetricType;
  operator: AlertOperator;
  threshold: number;
  notificationType: NotificationType;
  notificationConfig?: Record<string, any>;
  enabled?: boolean;
  createdAt?: Date;
}

class AlertRule extends Model<IAlertRuleAttributes> implements IAlertRuleAttributes {
  public id!: string;
  public name!: string;
  public metric!: AlertMetricType;
  public operator!: AlertOperator;
  public threshold!: number;
  public notificationType!: NotificationType;
  public notificationConfig?: Record<string, any>;
  public enabled!: boolean;
  public readonly createdAt!: Date;
}

AlertRule.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    metric: {
      type: DataTypes.ENUM('lag', 'tps', 'status'),
      allowNull: false,
    },
    operator: {
      type: DataTypes.ENUM('>', '>=', '<', '<=', '=', '!='),
      allowNull: false,
    },
    threshold: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    notificationType: {
      type: DataTypes.ENUM('email', 'webhook'),
      allowNull: false,
      field: 'notification_type',
    },
    notificationConfig: {
      type: DataTypes.JSONB,
      field: 'notification_config',
    },
    enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    sequelize,
    modelName: 'AlertRule',
    tableName: 'alert_rules',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  }
);

export default AlertRule;
