import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import WebhookConfig from './WebhookConfig';

class WebhookLog extends Model {
  public id!: string;
  public webhook_id!: string;
  public event_type!: string;
  public payload!: any;
  public status_code!: number | null;
  public response_body!: string | null;
  public sent_at!: Date;
  public error_message!: string | null;
}

WebhookLog.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    webhook_id: {
      type: DataTypes.UUID,
      references: {
        model: 'webhook_configs',
        key: 'id',
      },
      allowNull: false,
    },
    event_type: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    payload: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    status_code: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    response_body: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    sent_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    error_message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'webhook_logs',
    timestamps: false,
  }
);

WebhookLog.belongsTo(WebhookConfig, { foreignKey: 'webhook_id' });
WebhookConfig.hasMany(WebhookLog, { foreignKey: 'webhook_id' });

export default WebhookLog;
