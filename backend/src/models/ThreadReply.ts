import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ThreadReplyAttributes {
  id: string;
  root_message_id: string;
  parent_reply_id?: string;
  sender_id: string;
  content: any;
  created_at?: Date;
  updated_at?: Date;
}

interface ThreadReplyCreationAttributes extends Optional<ThreadReplyAttributes, 'id' | 'created_at' | 'updated_at'> {}

class ThreadReply extends Model<ThreadReplyAttributes, ThreadReplyCreationAttributes> implements ThreadReplyAttributes {
  public id!: string;
  public root_message_id!: string;
  public parent_reply_id?: string;
  public sender_id!: string;
  public content!: any;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ThreadReply.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true
    },
    root_message_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'messages',
        key: 'id'
      }
    },
    parent_reply_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: 'thread_replies',
        key: 'id'
      }
    },
    sender_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    content: {
      type: DataTypes.JSONB,
      allowNull: false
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
    tableName: 'thread_replies',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['root_message_id'] },
      { fields: ['sender_id'] },
      { fields: ['created_at'] }
    ]
  }
);

export default ThreadReply;