import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ReleaseTransaction extends Model {
  public id!: string;
  public release_id?: string;
  public app_id!: string;
  public env_id!: string;
  public transaction_status!: 'preparing' | 'prepared' | 'committing' | 'committed' | 'rolling_back' | 'rolled_back' | 'failed';
  public phase!: 'prepare' | 'commit' | 'compensate';
  public current_step!: number;
  public total_steps!: number;
  public step_details!: any[];
  public prepare_log!: any;
  public error_message?: string;
  public started_at!: Date;
  public completed_at?: Date;
  public readonly created_at!: Date;
}

ReleaseTransaction.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  release_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'config_releases',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  app_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'apps',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  env_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'environments',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  transaction_status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['preparing', 'prepared', 'committing', 'committed', 'rolling_back', 'rolled_back', 'failed']],
    },
  },
  phase: {
    type: DataTypes.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['prepare', 'commit', 'compensate']],
    },
  },
  current_step: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  total_steps: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  step_details: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
  },
  prepare_log: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: {},
  },
  error_message: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  started_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  completed_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'ReleaseTransaction',
  tableName: 'release_transactions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default ReleaseTransaction;