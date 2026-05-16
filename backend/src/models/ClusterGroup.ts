import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ClusterGroup extends Model {
  public id!: string;
  public name!: string;
  public description?: string;
  public app_id!: string;
  public created_by_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ClusterGroup.init({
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
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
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
  modelName: 'ClusterGroup',
  tableName: 'cluster_groups',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

export default ClusterGroup;
