import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export type SlaMetric = 'latency' | 'tps' | 'consistency';
export type NotificationLevel = 'normal' | 'warning' | 'critical';

export interface INotifier {
  type: 'email' | 'webhook' | 'slack';
  target: string;
  escalationLevel: number;
}

export interface ISlaPolicyAttributes {
  id?: string;
  taskId: string;
  metric: SlaMetric;
  threshold: number;
  evaluationWindowMinutes?: number;
  notificationLevel: NotificationLevel;
  notifiers?: INotifier[];
  enabled?: boolean;
  createdAt?: Date;
}

class SlaPolicy extends Model<ISlaPolicyAttributes> implements ISlaPolicyAttributes {
  public id!: string;
  public taskId!: string;
  public metric!: SlaMetric;
  public threshold!: number;
  public evaluationWindowMinutes!: number;
  public notificationLevel!: NotificationLevel;
  public notifiers?: INotifier[];
  public enabled!: boolean;
  public readonly createdAt!: Date;
}

SlaPolicy.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    taskId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'task_id',
      references: {
        model: SyncTask,
        key: 'id',
      },
    },
    metric: {
      type: DataTypes.ENUM('latency', 'tps', 'consistency'),
      allowNull: false,
    },
    threshold: {
      type: DataTypes.DECIMAL,
      allowNull: false,
    },
    evaluationWindowMinutes: {
      type: DataTypes.INTEGER,
      defaultValue: 5,
      field: 'evaluation_window_minutes',
    },
    notificationLevel: {
      type: DataTypes.ENUM('normal', 'warning', 'critical'),
      allowNull: false,
      field: 'notification_level',
    },
    notifiers: {
      type: DataTypes.JSONB,
    },
    enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    sequelize,
    modelName: 'SlaPolicy',
    tableName: 'sla_policies',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  }
);

SlaPolicy.belongsTo(SyncTask, { as: 'syncTask', foreignKey: 'taskId' });
SyncTask.hasMany(SlaPolicy, { as: 'slaPolicies', foreignKey: 'taskId' });

export default SlaPolicy;
