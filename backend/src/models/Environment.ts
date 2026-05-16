import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import App from './App';

class Environment extends Model {
  public id!: string;
  public app_id!: string;
  public name!: 'dev' | 'test' | 'staging' | 'prod';
  public deployment_regions!: any;
  public parent_env_id!: string | null;
  public requires_approval!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Environment.init(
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
    name: {
      type: DataTypes.ENUM('dev', 'test', 'staging', 'prod'),
      allowNull: false,
    },
    deployment_regions: {
      type: DataTypes.JSONB,
      defaultValue: [],
    },
    parent_env_id: {
      type: DataTypes.UUID,
      references: {
        model: 'environments',
        key: 'id',
      },
      allowNull: true,
    },
    requires_approval: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: 'environments',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        unique: true,
        fields: ['app_id', 'name'],
      },
    ],
  }
);

Environment.belongsTo(App, { foreignKey: 'app_id' });
Environment.belongsTo(Environment, { foreignKey: 'parent_env_id', as: 'parent' });
Environment.hasMany(Environment, { foreignKey: 'parent_env_id', as: 'children' });
App.hasMany(Environment, { foreignKey: 'app_id' });

export default Environment;
