import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import DataSource from './DataSource';
import SyncTask from './SyncTask';

export type ChangeType = 'insert' | 'update' | 'delete';

export interface IDataLineageAttributes {
  id?: string;
  targetTableName: string;
  targetPrimaryKey: string;
  sourceDataSourceId: string;
  sourceTableName: string;
  sourcePrimaryKey: string;
  syncTaskId: string;
  executionBatchId?: string;
  changeType?: ChangeType;
  processedAt?: Date;
  createdAt?: Date;
}

class DataLineage extends Model<IDataLineageAttributes> implements IDataLineageAttributes {
  public id!: string;
  public targetTableName!: string;
  public targetPrimaryKey!: string;
  public sourceDataSourceId!: string;
  public sourceTableName!: string;
  public sourcePrimaryKey!: string;
  public syncTaskId!: string;
  public executionBatchId?: string;
  public changeType?: ChangeType;
  public processedAt!: Date;
  public readonly createdAt!: Date;
}

DataLineage.init(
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
      references: {
        model: DataSource,
        key: 'id',
      },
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
      references: {
        model: SyncTask,
        key: 'id',
      },
    },
    executionBatchId: {
      type: DataTypes.UUID,
      field: 'execution_batch_id',
    },
    changeType: {
      type: DataTypes.ENUM('insert', 'update', 'delete'),
      field: 'change_type',
    },
    processedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'processed_at',
    },
  },
  {
    sequelize,
    modelName: 'DataLineage',
    tableName: 'data_lineage',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  }
);

DataLineage.belongsTo(DataSource, { as: 'sourceDataSource', foreignKey: 'sourceDataSourceId' });
DataLineage.belongsTo(SyncTask, { as: 'syncTask', foreignKey: 'syncTaskId' });

export default DataLineage;
