import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import ConfigRelease from './ConfigRelease';
import DeploymentGroup from './DeploymentGroup';

class PushLog extends Model {
  public id!: string;
  public release_id!: string;
  public instance_id!: string;
  public deployment_group_id!: string | null;
  public pushed_at!: Date;
  public status!: 'pending' | 'success' | 'failed' | 'timeout';
  public error_message!: string | null;
  public received_version!: string | null;
  public readonly created_at!: Date;
}

PushLog.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    release_id: {
      type: DataTypes.UUID,
      references: {
        model: 'config_releases',
        key: 'id',
      },
      allowNull: false,
    },
    instance_id: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    deployment_group_id: {
      type: DataTypes.UUID,
      references: {
        model: 'deployment_groups',
        key: 'id',
      },
      allowNull: true,
    },
    pushed_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    status: {
      type: DataTypes.ENUM('pending', 'success', 'failed', 'timeout'),
      defaultValue: 'pending',
    },
    error_message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    received_version: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'push_logs',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
  }
);

PushLog.belongsTo(ConfigRelease, { foreignKey: 'release_id' });
PushLog.belongsTo(DeploymentGroup, { foreignKey: 'deployment_group_id' });
ConfigRelease.hasMany(PushLog, { foreignKey: 'release_id' });
DeploymentGroup.hasMany(PushLog, { foreignKey: 'deployment_group_id' });

export default PushLog;
