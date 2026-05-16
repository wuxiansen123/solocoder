import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import App from './App';

class WebhookConfig extends Model {
  public id!: string;
  public app_id!: string;
  public name!: string;
  public url!: string;
  public secret!: string;
  public events!: any;
  public is_active!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

WebhookConfig.init(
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
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    secret: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    events: {
      type: DataTypes.JSONB,
      defaultValue: [],
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    sequelize,
    tableName: 'webhook_configs',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

WebhookConfig.belongsTo(App, { foreignKey: 'app_id' });
App.hasMany(WebhookConfig, { foreignKey: 'app_id' });

export default WebhookConfig;
