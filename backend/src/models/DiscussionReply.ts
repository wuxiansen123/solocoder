import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface DiscussionReplyAttributes {
  id: string;
  discussion_id: string;
  parent_id?: string;
  content: string;
  created_by: string;
  mentioned_user_ids?: string[];
  like_count: number;
  is_instructor_reply: boolean;
  is_accepted: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface DiscussionReplyCreationAttributes extends Optional<DiscussionReplyAttributes, 'id' | 'created_at' | 'updated_at' | 'like_count' | 'is_instructor_reply' | 'is_accepted'> {}

class DiscussionReply extends Model<DiscussionReplyAttributes, DiscussionReplyCreationAttributes> implements DiscussionReplyAttributes {
  public id!: string;
  public discussion_id!: string;
  public parent_id?: string;
  public content!: string;
  public created_by!: string;
  public mentioned_user_ids?: string[];
  public like_count!: number;
  public is_instructor_reply!: boolean;
  public is_accepted!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

DiscussionReply.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    discussion_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    parent_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    mentioned_user_ids: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      allowNull: true,
    },
    like_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    is_instructor_reply: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    is_accepted: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    deleted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'discussion_replies',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
    indexes: [
      { fields: ['discussion_id'] },
      { fields: ['parent_id'] },
      { fields: ['created_by'] },
      { fields: ['is_instructor_reply'] },
    ],
  }
);

export default DiscussionReply;
