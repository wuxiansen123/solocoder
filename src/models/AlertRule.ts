import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AlertCondition {
  type: 'count' | 'rate';
  operator: 'gt' | 'lt' | 'gte' | 'lte' | 'eq';
  value: number;
}

interface NotifyConfig {
  webhookUrl?: string;
  slackChannel?: string;
  email?: string;
}

interface SuppressionConfig {
  silenceMinutes?: number;
  maxNotificationsPerHour?: number;
  dependentAlertRuleIds?: string[];
}

interface EscalationConfig {
  enabled: boolean;
  autoAckTimeoutMinutes: number;
  escalateToUserId?: string;
  escalateToChannel?: string;
}

interface AlertRuleAttributes {
  id: string;
  name: string;
  query: string;
  interval: number;
  condition: AlertCondition;
  silenceMinutes: number;
  notifyChannel: 'webhook' | 'slack' | 'email';
  notifyConfig: NotifyConfig;
  suppressionConfig?: SuppressionConfig;
  escalationConfig?: EscalationConfig;
  enabled: boolean;
  lastTriggeredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface AlertRuleCreationAttributes extends Optional<AlertRuleAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class AlertRule extends Model<AlertRuleAttributes, AlertRuleCreationAttributes> implements AlertRuleAttributes {
  public id!: string;
  public name!: string;
  public query!: string;
  public interval!: number;
  public condition!: AlertCondition;
  public silenceMinutes!: number;
  public notifyChannel!: 'webhook' | 'slack' | 'email';
  public notifyConfig!: NotifyConfig;
  public suppressionConfig?: SuppressionConfig;
  public escalationConfig?: EscalationConfig;
  public enabled!: boolean;
  public lastTriggeredAt?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

AlertRule.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    query: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    interval: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 5
    },
    condition: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    silenceMinutes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 60
    },
    notifyChannel: {
      type: DataTypes.ENUM('webhook', 'slack', 'email'),
      allowNull: false
    },
    notifyConfig: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    suppressionConfig: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    escalationConfig: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    lastTriggeredAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'alert_rules',
    timestamps: true
  }
);

export default AlertRule;
