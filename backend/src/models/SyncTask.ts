import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import DataSource from './DataSource';

export type SyncType = 'full' | 'incremental' | 'realtime_cdc';
export type TaskStatus = 'idle' | 'running' | 'paused' | 'error' | 'stopped';

export interface IShadowTarget {
  enabled: boolean;
  shadowTableSuffix: string;
  switchTime?: Date;
  rollbackTime?: Date;
}

export interface ISyncTaskAttributes {
  id?: string;
  name: string;
  sourceDataSourceId: string;
  targetDataSourceId: string;
  sourceObjectName: string;
  targetObjectName: string;
  syncType: SyncType;
  fieldMapping?: Array<{ sourceField: string; targetField: string; transform?: string }>;
  transformRules?: Array<{ type: string; params: Record<string, any> }>;
  scheduleConfig?: {
    mode: 'once' | 'cron' | 'continuous';
    cronExpr?: string;
    batchSize?: number;
    maxTps?: number;
  };
  shadowTarget?: IShadowTarget;
  status?: TaskStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

class SyncTask extends Model<ISyncTaskAttributes> implements ISyncTaskAttributes {
  public id!: string;
  public name!: string;
  public sourceDataSourceId!: string;
  public targetDataSourceId!: string;
  public sourceObjectName!: string;
  public targetObjectName!: string;
  public syncType!: SyncType;
  public fieldMapping?: Array<{ sourceField: string; targetField: string; transform?: string }>;
  public transformRules?: Array<{ type: string; params: Record<string, any> }>;
  public scheduleConfig?: {
    mode: 'once' | 'cron' | 'continuous';
    cronExpr?: string;
    batchSize?: number;
    maxTps?: number;
  };
  public shadowTarget?: IShadowTarget;
  public status!: TaskStatus;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

SyncTask.init(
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
    sourceDataSourceId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'source_data_source_id',
      references: {
        model: DataSource,
        key: 'id',
      },
    },
    targetDataSourceId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'target_data_source_id',
      references: {
        model: DataSource,
        key: 'id',
      },
    },
    sourceObjectName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'source_object_name',
    },
    targetObjectName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'target_object_name',
    },
    syncType: {
      type: DataTypes.ENUM('full', 'incremental', 'realtime_cdc'),
      allowNull: false,
      field: 'sync_type',
    },
    fieldMapping: {
      type: DataTypes.JSONB,
      field: 'field_mapping',
    },
    transformRules: {
      type: DataTypes.JSONB,
      field: 'transform_rules',
    },
    scheduleConfig: {
      type: DataTypes.JSONB,
      field: 'schedule_config',
    },
    shadowTarget: {
      type: DataTypes.JSONB,
      field: 'shadow_target',
    },
    status: {
      type: DataTypes.ENUM('idle', 'running', 'paused', 'error', 'stopped'),
      allowNull: false,
      defaultValue: 'idle',
    },
  },
  {
    sequelize,
    modelName: 'SyncTask',
    tableName: 'sync_tasks',
    timestamps: true,
    underscored: true,
  }
);

SyncTask.belongsTo(DataSource, { as: 'sourceDataSource', foreignKey: 'sourceDataSourceId' });
SyncTask.belongsTo(DataSource, { as: 'targetDataSource', foreignKey: 'targetDataSourceId' });

export default SyncTask;
