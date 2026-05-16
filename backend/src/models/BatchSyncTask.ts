import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class BatchSyncTask extends Model {
  public id!: string;
  public group_id!: string;
  public config_keys!: string[];
  public phase_strategy!: any;
  public current_phase!: number;
  public status!: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
  public results!: any[];
  public started_by_id?: string;
  public started_at?: Date;
  public completed_at?: Date;
  public readonly created_at!: Date;
}

BatchSyncTask.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  group_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'cluster_groups',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  config_keys: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  phase_strategy: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  current_phase: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'pending',
    validate: {
      isIn: [['pending', 'running', 'paused', 'completed', 'failed']],
    },
  },
  results: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
  },
  started_by_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
  },
  started_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  completed_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'BatchSyncTask',
  tableName: 'batch_sync_tasks',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default BatchSyncTask;
