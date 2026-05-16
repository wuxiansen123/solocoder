import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ApiAppAttributes {
  id: number;
  name: string;
  app_key: string;
  app_secret: string;
  permissions: string[];
  webhook_url?: string;
  status: 'enabled' | 'disabled';
  created_at: Date;
  updated_at: Date;
}

interface ApiAppCreationAttributes extends Optional<ApiAppAttributes, 'id' | 'created_at' | 'updated_at'> {}

class ApiApp extends Model<ApiAppAttributes, ApiAppCreationAttributes> implements ApiAppAttributes {
  public id!: number;
  public name!: string;
  public app_key!: string;
  public app_secret!: string;
  public permissions!: string[];
  public webhook_url?: string;
  public status!: 'enabled' | 'disabled';
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ApiApp.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    app_key: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true
    },
    app_secret: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    permissions: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: []
    },
    webhook_url: {
      type: DataTypes.STRING(500)
    },
    status: {
      type: DataTypes.ENUM('enabled', 'disabled'),
      allowNull: false,
      defaultValue: 'enabled'
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'api_apps',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

export default ApiApp;