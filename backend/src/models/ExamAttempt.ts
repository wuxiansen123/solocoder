import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ExamAttemptAttributes {
  id: string;
  exam_id: string;
  user_id: string;
  attempt_number: number;
  questions: object;
  answers?: object;
  score?: number;
  is_passed?: boolean;
  is_submitted: boolean;
  started_at: Date;
  submitted_at?: Date;
  graded_at?: Date;
  graded_by?: string;
  time_spent_seconds?: number;
  screen_switch_count: number;
  is_cheating_suspected: boolean;
  cheating_reason?: string;
  created_at: Date;
}

interface ExamAttemptCreationAttributes extends Optional<ExamAttemptAttributes, 'id' | 'started_at' | 'created_at' | 'is_submitted' | 'screen_switch_count' | 'is_cheating_suspected' | 'attempt_number'> {}

class ExamAttempt extends Model<ExamAttemptAttributes, ExamAttemptCreationAttributes> implements ExamAttemptAttributes {
  public id!: string;
  public exam_id!: string;
  public user_id!: string;
  public attempt_number!: number;
  public questions!: object;
  public answers?: object;
  public score?: number;
  public is_passed?: boolean;
  public is_submitted!: boolean;
  public readonly started_at!: Date;
  public submitted_at?: Date;
  public graded_at?: Date;
  public graded_by?: string;
  public time_spent_seconds?: number;
  public screen_switch_count!: number;
  public is_cheating_suspected!: boolean;
  public cheating_reason?: string;
  public readonly created_at!: Date;
}

ExamAttempt.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    exam_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    attempt_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    questions: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    answers: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    score: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    is_passed: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
    },
    is_submitted: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    started_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    submitted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    graded_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    graded_by: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    time_spent_seconds: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    screen_switch_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    is_cheating_suspected: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    cheating_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'exam_attempts',
    timestamps: false,
    indexes: [
      {
        fields: ['exam_id', 'user_id', 'attempt_number'],
        unique: true,
      },
      {
        fields: ['user_id', 'is_submitted'],
      },
    ],
  }
);

export default ExamAttempt;
