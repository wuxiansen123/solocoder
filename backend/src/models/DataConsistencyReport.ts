import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export interface IDataConsistencyReportAttributes {
  id?: string;
  taskId: string;
  totalSourceRows: number;
  totalTargetRows: number;
  matchedRows: number;
  mismatchRows: number;
  missingInTarget: number;
  missingInSource: number;
  consistencyRate: number;
  checkTime: Date;
  status: string;
  createdAt?: Date;
}

class DataConsistencyReport extends Model<IDataConsistencyReportAttributes>
  implements IDataConsistencyReportAttributes {
  public id!: string;
  public taskId!: string;
  public totalSourceRows!: number;
  public totalTargetRows!: number;
  public matchedRows!: number;
  public mismatchRows!: number;
  public missingInTarget!: number;
  public missingInSource!: number;
  public consistencyRate!: number;
  public checkTime!: Date;
  public status!: string;
  public readonly createdAt!: Date;
}

DataConsistencyReport.init(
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
    totalSourceRows: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'total_source_rows',
    },
    totalTargetRows: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'total_target_rows',
    },
    matchedRows: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'matched_rows',
    },
    mismatchRows: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'mismatch_rows',
    },
    missingInTarget: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'missing_in_target',
    },
    missingInSource: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'missing_in_source',
    },
    consistencyRate: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
      field: 'consistency_rate',
    },
    checkTime: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'check_time',
    },
    status: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'pending',
    },
  },
  {
    sequelize,
    modelName: 'DataConsistencyReport',
    tableName: 'data_consistency_reports',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      {
        fields: ['task_id'],
      },
      {
        fields: ['check_time'],
      },
    ],
  }
);

DataConsistencyReport.belongsTo(SyncTask, { as: 'syncTask', foreignKey: 'taskId' });

export default DataConsistencyReport;
