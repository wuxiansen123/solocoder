import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ExportConfig {
  queryParams?: any;
  sql?: string;
  analysisType?: string;
}

interface ExportTaskAttributes {
  id: string;
  name: string;
  type: string;
  config: ExportConfig;
  cron_schedule?: string;
  emails: string[];
  is_enabled: boolean;
  last_executed_at?: Date;
  creator_id?: string;
  created_at: Date;
  updated_at: Date;
}

interface ExportTaskCreationAttributes extends Optional<ExportTaskAttributes, 'id' | 'type' | 'config' | 'emails' | 'is_enabled' | 'created_at' | 'updated_at'> {}

class ExportTask extends Model<ExportTaskAttributes, ExportTaskCreationAttributes> implements ExportTaskAttributes {
  public id!: string;
  public name!: string;
  public type!: string;
  public config!: ExportConfig;
  public cron_schedule?: string;
  public emails!: string[];
  public is_enabled!: boolean;
  public last_executed_at?: Date;
  public creator_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ExportTask.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING(16),
      defaultValue: 'csv',
    },
    config: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    cron_schedule: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    emails: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      defaultValue: [],
    },
    is_enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    last_executed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    creator_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'export_tasks',
    timestamps: true,
    underscored: true,
  }
);

export default ExportTask;
