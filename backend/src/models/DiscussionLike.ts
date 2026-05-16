import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface DiscussionLikeAttributes {
  id: string;
  discussion_id?: string;
  reply_id?: string;
  user_id: string;
  created_at: Date;
}

interface DiscussionLikeCreationAttributes extends Optional<DiscussionLikeAttributes, 'id' | 'created_at'> {}

class DiscussionLike extends Model<DiscussionLikeAttributes, DiscussionLikeCreationAttributes> implements DiscussionLikeAttributes {
  public id!: string;
  public discussion_id?: string;
  public reply_id?: string;
  public user_id!: string;
  public readonly created_at!: Date;
}

DiscussionLike.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    discussion_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    reply_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'discussion_likes',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
    indexes: [
      { fields: ['discussion_id', 'user_id'], unique: true },
      { fields: ['reply_id', 'user_id'], unique: true },
    ],
  }
);

export default DiscussionLike;
