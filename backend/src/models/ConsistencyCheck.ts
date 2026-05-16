import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export type CheckType = 'row_count' | 'full_data';
export type CheckStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface ICheckScope {
  table: string;
  splitField: string;
  splitCount: number;
  condition?: string;
}

export interface IConsistencyCheckAttributes {
  id?: string;
  taskId: string;
  checkType: CheckType;
  checkScope: ICheckScope;
  status?: CheckStatus;
  sourceRows?: number;
  targetRows?: number;
  diffRows?: number;
  sourceOnlyRows?: number;
  targetOnlyRows?: number;
  dataMismatchRows?: number;
  startTime?: Date;
  endTime?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

class ConsistencyCheck extends Model<IConsistencyCheckAttributes> implements IConsistencyCheckAttributes {
  public id!: string;
  public taskId!: string;
  public checkType!: CheckType;
  public checkScope!: ICheckScope;
  public status!: CheckStatus;
  public sourceRows!: number;
  public targetRows!: number;
  public diffRows!: number;
  public sourceOnlyRows!: number;
  public targetOnlyRows!: number;
  public dataMismatchRows!: number;
  public startTime?: Date;
  public endTime?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ConsistencyCheck.init(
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
    checkType: {
      type: DataTypes.ENUM('row_count', 'full_data'),
      allowNull: false,
      field: 'check_type',
    },
    checkScope: {
      type: DataTypes.JSONB,
      allowNull: false,
      field: 'check_scope',
    },
    status: {
      type: DataTypes.ENUM('pending', 'running', 'completed', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
    sourceRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'source_rows',
    },
    targetRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'target_rows',
    },
    diffRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'diff_rows',
    },
    sourceOnlyRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'source_only_rows',
    },
    targetOnlyRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'target_only_rows',
    },
    dataMismatchRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'data_mismatch_rows',
    },
    startTime: {
      type: DataTypes.DATE,
      field: 'start_time',
    },
    endTime: {
      type: DataTypes.DATE,
      field: 'end_time',
    },
  },
  {
    sequelize,
    modelName: 'ConsistencyCheck',
    tableName: 'consistency_checks',
    timestamps: true,
    underscored: true,
  }
);

ConsistencyCheck.belongsTo(SyncTask, { as: 'syncTask', foreignKey: 'taskId' });
SyncTask.hasMany(ConsistencyCheck, { as: 'consistencyChecks', foreignKey: 'taskId' });

export default ConsistencyCheck;
