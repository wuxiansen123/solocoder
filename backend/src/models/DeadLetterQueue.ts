import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export type DLQStatus = 'pending' | 'retrying' | 'resolved' | 'failed';

export interface IDeadLetterQueueAttributes {
  id?: string;
  taskId: string;
  data: Record<string, any>;
  failureReason: string;
  retryCount?: number;
  status?: DLQStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

class DeadLetterQueue extends Model<IDeadLetterQueueAttributes> implements IDeadLetterQueueAttributes {
  public id!: string;
  public taskId!: string;
  public data!: Record<string, any>;
  public failureReason!: string;
  public retryCount!: number;
  public status!: DLQStatus;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

DeadLetterQueue.init(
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
    data: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    failureReason: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'failure_reason',
    },
    retryCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'retry_count',
    },
    status: {
      type: DataTypes.ENUM('pending', 'retrying', 'resolved', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
  },
  {
    sequelize,
    modelName: 'DeadLetterQueue',
    tableName: 'dead_letter_queue',
    timestamps: true,
    underscored: true,
  }
);

DeadLetterQueue.belongsTo(SyncTask, { as: 'task', foreignKey: 'taskId' });

export default DeadLetterQueue;
