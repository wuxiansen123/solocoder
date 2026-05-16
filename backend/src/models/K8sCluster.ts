import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class K8sCluster extends Model {
  public id!: string;
  public name!: string;
  public api_server_url!: string;
  public kube_config!: string;
  public version?: string;
  public status!: 'connected' | 'disconnected' | 'error';
  public last_heartbeat?: Date;
  public namespace_selector!: string;
  public sync_interval_seconds!: number;
  public created_by_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

K8sCluster.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
  },
  api_server_url: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  kube_config: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  version: {
    type: DataTypes.STRING(50),
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'disconnected',
    validate: {
      isIn: [['connected', 'disconnected', 'error']],
    },
  },
  last_heartbeat: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  namespace_selector: {
    type: DataTypes.STRING(255),
    allowNull: false,
    defaultValue: '*',
  },
  sync_interval_seconds: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 30,
  },
  created_by_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
  },
}, {
  sequelize,
  modelName: 'K8sCluster',
  tableName: 'k8s_clusters',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

export default K8sCluster;
