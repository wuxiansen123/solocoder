import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import { ChangeType } from './DataLineage';

export interface IDataDeadLetterLineageAttributes {
  id?: string;
  targetTableName: string;
  targetPrimaryKey: string;
  sourceDataSourceId: string;
  sourceTableName: string;
  sourcePrimaryKey: string;
  syncTaskId: string;
  executionBatchId?: string;
  changeType?: ChangeType;
  errorMessage: string;
  retryCount?: number;
  resolved?: boolean;
  createdAt?: Date;
}

class DataDeadLetterLineage extends Model<IDataDeadLetterLineageAttributes> implements IDataDeadLetterLineageAttributes {
  public id!: string;
  public targetTableName!: string;
  public targetPrimaryKey!: string;
  public sourceDataSourceId!: string;
  public sourceTableName!: string;
  public sourcePrimaryKey!: string;
  public syncTaskId!: string;
  public executionBatchId?: string;
  public changeType?: ChangeType;
  public errorMessage!: string;
  public retryCount!: number;
  public resolved!: boolean;
  public readonly createdAt!: Date;
}

DataDeadLetterLineage.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    targetTableName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'target_table_name',
    },
    targetPrimaryKey: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'target_primary_key',
    },
    sourceDataSourceId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'source_data_source_id',
    },
    sourceTableName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'source_table_name',
    },
    sourcePrimaryKey: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'source_primary_key',
    },
    syncTaskId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'sync_task_id',
    },
    executionBatchId: {
      type: DataTypes.UUID,
      field: 'execution_batch_id',
    },
    changeType: {
      type: DataTypes.ENUM('INSERT', 'UPDATE', 'DELETE'),
      field: 'change_type',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'error_message',
    },
    retryCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'retry_count',
    },
    resolved: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: 'DataDeadLetterLineage',
    tableName: 'dead_letter_lineage',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      {
        fields: ['sync_task_id'],
      },
      {
        fields: ['resolved'],
      },
      {
        fields: ['source_data_source_id'],
      },
    ],
  }
);

export default DataDeadLetterLineage;
