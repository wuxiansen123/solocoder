import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import AlertRule from './AlertRule';
import SyncTask from './SyncTask';

export type AlertStatus = 'triggered' | 'acknowledged' | 'resolved';

export interface IAlertEventAttributes {
  id?: string;
  ruleId: string;
  taskId?: string;
  triggerValue: number;
  description: string;
  status?: AlertStatus;
  triggeredAt?: Date;
  resolvedAt?: Date;
}

class AlertEvent extends Model<IAlertEventAttributes> implements IAlertEventAttributes {
  public id!: string;
  public ruleId!: string;
  public taskId?: string;
  public triggerValue!: number;
  public description!: string;
  public status!: AlertStatus;
  public readonly triggeredAt!: Date;
  public readonly resolvedAt?: Date;
}

AlertEvent.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    ruleId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'rule_id',
      references: {
        model: AlertRule,
        key: 'id',
      },
    },
    taskId: {
      type: DataTypes.UUID,
      field: 'task_id',
      references: {
        model: SyncTask,
        key: 'id',
      },
    },
    triggerValue: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      field: 'trigger_value',
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('triggered', 'acknowledged', 'resolved'),
      allowNull: false,
      defaultValue: 'triggered',
    },
    triggeredAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'triggered_at',
    },
    resolvedAt: {
      type: DataTypes.DATE,
      field: 'resolved_at',
    },
  },
  {
    sequelize,
    modelName: 'AlertEvent',
    tableName: 'alert_events',
    timestamps: false,
    underscored: true,
  }
);

AlertEvent.belongsTo(AlertRule, { as: 'rule', foreignKey: 'ruleId' });
AlertEvent.belongsTo(SyncTask, { as: 'task', foreignKey: 'taskId' });

export default AlertEvent;
