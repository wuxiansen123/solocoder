import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface PinnedMessageAttributes {
  id: string;
  conversation_id: string;
  message_id: string;
  pinned_by: string;
  created_at?: Date;
}

interface PinnedMessageCreationAttributes extends Optional<PinnedMessageAttributes, 'id' | 'created_at'> {}

class PinnedMessage extends Model<PinnedMessageAttributes, PinnedMessageCreationAttributes> implements PinnedMessageAttributes {
  public id!: string;
  public conversation_id!: string;
  public message_id!: string;
  public pinned_by!: string;
  public readonly created_at!: Date;
}

PinnedMessage.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true
    },
    conversation_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'conversations',
        key: 'id'
      }
    },
    message_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'messages',
        key: 'id'
      }
    },
    pinned_by: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'pinned_messages',
    timestamps: false,
    indexes: [
      { fields: ['conversation_id'] },
      { fields: ['message_id'] },
      { unique: true, fields: ['conversation_id', 'message_id'] }
    ]
  }
);

export default PinnedMessage;