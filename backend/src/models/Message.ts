import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';
import { generateId } from '../utils/snowflake';

export type MessageType = 'text' | 'image' | 'file' | 'voice' | 'video' | 'location' | 'system' | 'reply';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'deleted';

export class Message extends Model {
  public id!: bigint;
  public conversation_id!: bigint;
  public sender_id!: bigint;
  public type!: MessageType;
  public content!: any;
  public reference_message_id!: bigint | null;
  public edit_history!: any | null;
  public status!: MessageStatus;
  public client_msg_id!: string | null;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Message.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      defaultValue: () => generateId()
    },
    conversation_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    sender_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: {
        isIn: [['text', 'image', 'file', 'voice', 'video', 'location', 'system', 'reply']]
      }
    },
    content: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    reference_message_id: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    edit_history: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'sent',
      validate: {
        isIn: [['sending', 'sent', 'delivered', 'read', 'failed', 'deleted']]
      }
    },
    client_msg_id: {
      type: DataTypes.STRING(100),
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'messages',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

export default Message;