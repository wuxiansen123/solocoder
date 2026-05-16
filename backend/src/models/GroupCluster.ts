import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class GroupCluster extends Model {
  public id!: string;
  public group_id!: string;
  public env_id!: string;
  public k8s_cluster_id?: string;
  public is_base!: boolean;
  public override_config!: any;
  public sync_order!: number;
  public readonly created_at!: Date;
}

GroupCluster.init({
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
  env_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'environments',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  k8s_cluster_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'k8s_clusters',
      key: 'id',
    },
    onDelete: 'SET NULL',
  },
  is_base: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  override_config: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: {},
  },
  sync_order: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
}, {
  sequelize,
  modelName: 'GroupCluster',
  tableName: 'group_clusters',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['group_id', 'env_id'],
    },
  ],
});

export default GroupCluster;
