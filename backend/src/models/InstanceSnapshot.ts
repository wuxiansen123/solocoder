import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class InstanceSnapshot extends Model {
  public id!: string;
  public app_id!: string;
  public instance_id!: string;
  public env_id!: string;
  public config_snapshot!: any;
  public snapshot_time!: Date;
  public readonly created_at!: Date;
}

InstanceSnapshot.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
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
  instance_id: {
    type: DataTypes.STRING(255),
    allowNull: false,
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
  config_snapshot: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  snapshot_time: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  sequelize,
  modelName: 'InstanceSnapshot',
  tableName: 'instance_snapshots',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default InstanceSnapshot;
