import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CourseSectionAttributes {
  id: string;
  course_id: string;
  title: string;
  description?: string;
  type: 'video' | 'document' | 'quiz' | 'text';
  content_url?: string;
  content?: string;
  duration_seconds: number;
  sort_order: number;
  is_free: boolean;
  created_at: Date;
  updated_at: Date;
}

interface CourseSectionCreationAttributes extends Optional<CourseSectionAttributes, 'id' | 'created_at' | 'updated_at' | 'duration_seconds' | 'sort_order' | 'is_free' | 'type'> {}

class CourseSection extends Model<CourseSectionAttributes, CourseSectionCreationAttributes> implements CourseSectionAttributes {
  public id!: string;
  public course_id!: string;
  public title!: string;
  public description?: string;
  public type!: 'video' | 'document' | 'quiz' | 'text';
  public content_url?: string;
  public content?: string;
  public duration_seconds!: number;
  public sort_order!: number;
  public is_free!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

CourseSection.init(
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
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    type: {
      type: DataTypes.ENUM('video', 'document', 'quiz', 'text'),
      allowNull: false,
      defaultValue: 'video',
    },
    content_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    duration_seconds: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    is_free: {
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
  },
  {
    sequelize,
    tableName: 'course_sections',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['course_id', 'sort_order'],
      },
    ],
  }
);

export default CourseSection;
