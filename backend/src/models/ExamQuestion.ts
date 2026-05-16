import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ExamQuestionAttributes {
  id: string;
  bank_id: string;
  type: 'single_choice' | 'multiple_choice' | 'judgment' | 'short_answer';
  difficulty: 'easy' | 'medium' | 'hard';
  content: object;
  answer: object;
  explanation?: string;
  tags?: string[];
  score: number;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface ExamQuestionCreationAttributes extends Optional<ExamQuestionAttributes, 'id' | 'created_at' | 'updated_at' | 'difficulty' | 'score'> {}

class ExamQuestion extends Model<ExamQuestionAttributes, ExamQuestionCreationAttributes> implements ExamQuestionAttributes {
  public id!: string;
  public bank_id!: string;
  public type!: 'single_choice' | 'multiple_choice' | 'judgment' | 'short_answer';
  public difficulty!: 'easy' | 'medium' | 'hard';
  public content!: object;
  public answer!: object;
  public explanation?: string;
  public tags?: string[];
  public score!: number;
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

ExamQuestion.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    bank_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('single_choice', 'multiple_choice', 'judgment', 'short_answer'),
      allowNull: false,
    },
    difficulty: {
      type: DataTypes.ENUM('easy', 'medium', 'hard'),
      allowNull: false,
      defaultValue: 'medium',
    },
    content: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    answer: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    explanation: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 10,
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
    tableName: 'exam_questions',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
    indexes: [
      {
        fields: ['bank_id', 'type', 'difficulty'],
      },
    ],
  }
);

export default ExamQuestion;
