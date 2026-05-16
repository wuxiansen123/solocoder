import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import App from './App';
import Environment from './Environment';
import User from './User';

class ConfigRelease extends Model {
  public id!: string;
  public app_id!: string;
  public env_id!: string;
  public version!: string;
  public release_type!: 'full' | 'gray' | 'rollback';
  public config_snapshot!: any;
  public change_diff!: any;
  public approval_status!: 'pending' | 'approved' | 'rejected';
  public approver_id!: string | null;
  public approval_comment!: string | null;
  public approved_at!: Date | null;
  public publisher_id!: string | null;
  public publish_status!: 'releasing' | 'released' | 'rolling_back' | 'rolled_back';
  public gray_percent!: number;
  public started_at!: Date;
  public completed_at!: Date | null;
  public readonly created_at!: Date;
}

ConfigRelease.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    app_id: {
      type: DataTypes.UUID,
      references: {
        model: 'apps',
        key: 'id',
      },
      allowNull: false,
    },
    env_id: {
      type: DataTypes.UUID,
      references: {
        model: 'environments',
        key: 'id',
      },
      allowNull: false,
    },
    version: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    release_type: {
      type: DataTypes.ENUM('full', 'gray', 'rollback'),
      defaultValue: 'full',
    },
    config_snapshot: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    change_diff: {
      type: DataTypes.JSONB,
      defaultValue: [],
    },
    approval_status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
    },
    approver_id: {
      type: DataTypes.UUID,
      references: {
        model: 'users',
        key: 'id',
      },
      allowNull: true,
    },
    approval_comment: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    approved_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    publisher_id: {
      type: DataTypes.UUID,
      references: {
        model: 'users',
        key: 'id',
      },
      allowNull: true,
    },
    publish_status: {
      type: DataTypes.ENUM('releasing', 'released', 'rolling_back', 'rolled_back'),
      defaultValue: 'releasing',
    },
    gray_percent: {
      type: DataTypes.INTEGER,
      defaultValue: 100,
      validate: {
        min: 0,
        max: 100,
      },
    },
    started_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'config_releases',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
  }
);

ConfigRelease.belongsTo(App, { foreignKey: 'app_id' });
ConfigRelease.belongsTo(Environment, { foreignKey: 'env_id' });
ConfigRelease.belongsTo(User, { foreignKey: 'approver_id', as: 'approver' });
ConfigRelease.belongsTo(User, { foreignKey: 'publisher_id', as: 'publisher' });
App.hasMany(ConfigRelease, { foreignKey: 'app_id' });
Environment.hasMany(ConfigRelease, { foreignKey: 'env_id' });

export default ConfigRelease;
