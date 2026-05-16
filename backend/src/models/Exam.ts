import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ExamAttributes {
  id: string;
  title: string;
  description?: string;
  training_plan_id?: string;
  course_id?: string;
  question_selection_rules: object;
  fixed_questions?: object;
  duration_minutes: number;
  passing_score: number;
  max_attempts: number;
  start_time?: Date;
  end_time?: Date;
  enable_anti_cheating: boolean;
  status: 'draft' | 'published' | 'ended';
  created_by: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface ExamCreationAttributes extends Optional<ExamAttributes, 'id' | 'created_at' | 'updated_at' | 'duration_minutes' | 'passing_score' | 'max_attempts' | 'enable_anti_cheating' | 'status'> {}

class Exam extends Model<ExamAttributes, ExamCreationAttributes> implements ExamAttributes {
  public id!: string;
  public title!: string;
  public description?: string;
  public training_plan_id?: string;
  public course_id?: string;
  public question_selection_rules!: object;
  public fixed_questions?: object;
  public duration_minutes!: number;
  public passing_score!: number;
  public max_attempts!: number;
  public start_time?: Date;
  public end_time?: Date;
  public enable_anti_cheating!: boolean;
  public status!: 'draft' | 'published' | 'ended';
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

Exam.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    training_plan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    question_selection_rules: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    fixed_questions: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    duration_minutes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 60,
    },
    passing_score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 60,
    },
    max_attempts: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 3,
    },
    start_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    end_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    enable_anti_cheating: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    status: {
      type: DataTypes.ENUM('draft', 'published', 'ended'),
      allowNull: false,
      defaultValue: 'draft',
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
    tableName: 'exams',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
  }
);

export default Exam;
