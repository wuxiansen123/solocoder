import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CourseDiscussionAttributes {
  id: string;
  course_id: string;
  title: string;
  content: string;
  created_by: string;
  is_pinned: boolean;
  is_essence: boolean;
  view_count: number;
  reply_count: number;
  like_count: number;
  last_reply_at?: Date;
  tags?: string[];
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface CourseDiscussionCreationAttributes extends Optional<CourseDiscussionAttributes, 'id' | 'created_at' | 'updated_at' | 'is_pinned' | 'is_essence' | 'view_count' | 'reply_count' | 'like_count'> {}

class CourseDiscussion extends Model<CourseDiscussionAttributes, CourseDiscussionCreationAttributes> implements CourseDiscussionAttributes {
  public id!: string;
  public course_id!: string;
  public title!: string;
  public content!: string;
  public created_by!: string;
  public is_pinned!: boolean;
  public is_essence!: boolean;
  public view_count!: number;
  public reply_count!: number;
  public like_count!: number;
  public last_reply_at?: Date;
  public tags?: string[];
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

CourseDiscussion.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    is_pinned: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    is_essence: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    view_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    reply_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    like_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    last_reply_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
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
    tableName: 'course_discussions',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
    indexes: [
      { fields: ['course_id'] },
      { fields: ['created_by'] },
      { fields: ['is_pinned'] },
      { fields: ['last_reply_at'] },
    ],
  }
);

export default CourseDiscussion;
