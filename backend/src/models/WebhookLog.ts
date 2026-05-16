import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface WebhookLogAttributes {
  id: number;
  api_app_id: number;
  event_type: string;
  event_data: any;
  webhook_url: string;
  status: 'pending' | 'success' | 'failed';
  retry_count: number;
  last_retry_at?: Date;
  response?: string;
  created_at: Date;
}

interface WebhookLogCreationAttributes extends Optional<WebhookLogAttributes, 'id' | 'created_at'> {}

class WebhookLog extends Model<WebhookLogAttributes, WebhookLogCreationAttributes> implements WebhookLogAttributes {
  public id!: number;
  public api_app_id!: number;
  public event_type!: string;
  public event_data!: any;
  public webhook_url!: string;
  public status!: 'pending' | 'success' | 'failed';
  public retry_count!: number;
  public last_retry_at?: Date;
  public response?: string;
  public readonly created_at!: Date;
}

WebhookLog.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    api_app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'api_apps',
        key: 'id'
      }
    },
    event_type: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    event_data: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    webhook_url: {
      type: DataTypes.STRING(500),
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('pending', 'success', 'failed'),
      allowNull: false,
      defaultValue: 'pending'
    },
    retry_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    last_retry_at: {
      type: DataTypes.DATE
    },
    response: {
      type: DataTypes.TEXT
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'webhook_logs',
    timestamps: false,
    indexes: [
      { fields: ['api_app_id'] },
      { fields: ['event_type'] },
      { fields: ['status'] }
    ]
  }
);

export default WebhookLog;