import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class K8sConfigmapBinding extends Model {
  public id!: string;
  public cluster_id!: string;
  public namespace!: string;
  public configmap_name!: string;
  public app_id!: string;
  public env_id!: string;
  public sync_mode!: 'push_only' | 'pull_only' | 'bidirectional';
  public last_sync_time?: Date;
  public sync_status!: 'idle' | 'syncing' | 'conflict' | 'error';
  public conflict_resolution!: 'last_write' | 'config_center_wins' | 'k8s_wins';
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

K8sConfigmapBinding.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  cluster_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'k8s_clusters',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  namespace: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  configmap_name: {
    type: DataTypes.STRING(255),
    allowNull: false,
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
  sync_mode: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'bidirectional',
    validate: {
      isIn: [['push_only', 'pull_only', 'bidirectional']],
    },
  },
  last_sync_time: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  sync_status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'idle',
    validate: {
      isIn: [['idle', 'syncing', 'conflict', 'error']],
    },
  },
  conflict_resolution: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'last_write',
    validate: {
      isIn: [['last_write', 'config_center_wins', 'k8s_wins']],
    },
  },
}, {
  sequelize,
  modelName: 'K8sConfigmapBinding',
  tableName: 'k8s_configmap_bindings',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      unique: true,
      fields: ['cluster_id', 'namespace', 'configmap_name'],
    },
  ],
});

export default K8sConfigmapBinding;
