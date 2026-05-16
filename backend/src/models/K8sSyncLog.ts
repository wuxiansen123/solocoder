import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class K8sSyncLog extends Model {
  public id!: string;
  public binding_id!: string;
  public direction!: 'to_k8s' | 'from_k8s';
  public sync_type!: 'full' | 'incremental';
  public changes?: any[];
  public status!: 'success' | 'failed' | 'conflict';
  public conflict_details?: any;
  public error_message?: string;
  public started_at!: Date;
  public completed_at?: Date;
  public readonly created_at!: Date;
}

K8sSyncLog.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  binding_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'k8s_configmap_bindings',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  direction: {
    type: DataTypes.STRING(10),
    allowNull: false,
    validate: {
      isIn: [['to_k8s', 'from_k8s']],
    },
  },
  sync_type: {
    type: DataTypes.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['full', 'incremental']],
    },
  },
  changes: {
    type: DataTypes.JSONB,
    allowNull: true,
    defaultValue: [],
  },
  status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['success', 'failed', 'conflict']],
    },
  },
  conflict_details: {
    type: DataTypes.JSONB,
    allowNull: true,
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
  modelName: 'K8sSyncLog',
  tableName: 'k8s_sync_logs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default K8sSyncLog;
