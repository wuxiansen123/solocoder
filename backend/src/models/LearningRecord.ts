import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface LearningRecordAttributes {
  id: string;
  user_id: string;
  course_id: string;
  section_id: string;
  watched_duration_seconds: number;
  total_duration_seconds: number;
  completion_percentage: number;
  is_completed: boolean;
  first_access_at: Date;
  last_access_at: Date;
  completed_at?: Date;
}

interface LearningRecordCreationAttributes extends Optional<LearningRecordAttributes, 'id' | 'first_access_at' | 'last_access_at' | 'watched_duration_seconds' | 'total_duration_seconds' | 'completion_percentage' | 'is_completed'> {}

class LearningRecord extends Model<LearningRecordAttributes, LearningRecordCreationAttributes> implements LearningRecordAttributes {
  public id!: string;
  public user_id!: string;
  public course_id!: string;
  public section_id!: string;
  public watched_duration_seconds!: number;
  public total_duration_seconds!: number;
  public completion_percentage!: number;
  public is_completed!: boolean;
  public readonly first_access_at!: Date;
  public readonly last_access_at!: Date;
  public completed_at?: Date;
}

LearningRecord.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    section_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    watched_duration_seconds: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    total_duration_seconds: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    completion_percentage: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    is_completed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    first_access_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    last_access_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'learning_records',
    timestamps: false,
    indexes: [
      {
        fields: ['user_id', 'course_id', 'section_id'],
        unique: true,
      },
      {
        fields: ['user_id', 'course_id'],
      },
      {
        fields: ['section_id'],
      },
      {
        fields: ['is_completed'],
      },
      {
        fields: ['last_access_at'],
      },
    ],
  }
);

export default LearningRecord;
