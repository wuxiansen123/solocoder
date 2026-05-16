import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface LearningPathAttributes {
  id: string;
  name: string;
  description?: string;
  target_position_id?: string;
  course_ids: string[];
  estimated_duration_hours?: number;
  is_auto_generated: boolean;
  is_active: boolean;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface LearningPathCreationAttributes extends Optional<LearningPathAttributes, 'id' | 'created_at' | 'updated_at' | 'course_ids' | 'is_auto_generated' | 'is_active'> {}

class LearningPath extends Model<LearningPathAttributes, LearningPathCreationAttributes> implements LearningPathAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public target_position_id?: string;
  public course_ids!: string[];
  public estimated_duration_hours?: number;
  public is_auto_generated!: boolean;
  public is_active!: boolean;
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

LearningPath.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    target_position_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    course_ids: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    estimated_duration_hours: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    is_auto_generated: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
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
    tableName: 'learning_paths',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
    indexes: [
      { fields: ['target_position_id'] },
      { fields: ['is_active'] },
    ],
  }
);

export default LearningPath;
