import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export type ExecutionStatus = 'running' | 'completed' | 'failed';

export interface ITaskExecutionAttributes {
  id?: string;
  taskId: string;
  startTime?: Date;
  endTime?: Date;
  totalRows?: number;
  successRows?: number;
  failedRows?: number;
  status?: ExecutionStatus;
  errorMessage?: string;
  createdAt?: Date;
}

class TaskExecution extends Model<ITaskExecutionAttributes> implements ITaskExecutionAttributes {
  public id!: string;
  public taskId!: string;
  public startTime!: Date;
  public endTime?: Date;
  public totalRows!: number;
  public successRows!: number;
  public failedRows!: number;
  public status!: ExecutionStatus;
  public errorMessage?: string;
  public readonly createdAt!: Date;
}

TaskExecution.init(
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
    startTime: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'start_time',
    },
    endTime: {
      type: DataTypes.DATE,
      field: 'end_time',
    },
    totalRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'total_rows',
    },
    successRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'success_rows',
    },
    failedRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'failed_rows',
    },
    status: {
      type: DataTypes.ENUM('running', 'completed', 'failed'),
      allowNull: false,
      defaultValue: 'running',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      field: 'error_message',
    },
  },
  {
    sequelize,
    modelName: 'TaskExecution',
    tableName: 'task_executions',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  }
);

TaskExecution.belongsTo(SyncTask, { as: 'task', foreignKey: 'taskId' });

export default TaskExecution;
