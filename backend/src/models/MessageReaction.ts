import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface MessageReactionAttributes {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at?: Date;
}

interface MessageReactionCreationAttributes extends Optional<MessageReactionAttributes, 'id' | 'created_at'> {}

class MessageReaction extends Model<MessageReactionAttributes, MessageReactionCreationAttributes> implements MessageReactionAttributes {
  public id!: string;
  public message_id!: string;
  public user_id!: string;
  public emoji!: string;
  public readonly created_at!: Date;
}

MessageReaction.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true
    },
    message_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'messages',
        key: 'id'
      }
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    emoji: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'message_reactions',
    timestamps: false,
    indexes: [
      { fields: ['message_id'] },
      { fields: ['user_id'] },
      { unique: true, fields: ['message_id', 'user_id', 'emoji'] }
    ]
  }
);

export default MessageReaction;