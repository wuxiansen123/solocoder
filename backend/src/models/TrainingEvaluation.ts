import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface TrainingEvaluationAttributes {
  id: string;
  training_plan_id?: string;
  course_id?: string;
  user_id: string;
  evaluator_id?: string;
  evaluation_type: 'pre_self' | 'post_self' | 'manager' | 'peer';
  template_id?: string;
  dimension_scores: any[];
  overall_score?: number;
  comments?: string;
  evaluation_time?: Date;
  is_completed: boolean;
  created_at: Date;
  updated_at: Date;
}

interface TrainingEvaluationCreationAttributes extends Optional<TrainingEvaluationAttributes, 'id' | 'created_at' | 'updated_at' | 'dimension_scores' | 'is_completed'> {}

class TrainingEvaluation extends Model<TrainingEvaluationAttributes, TrainingEvaluationCreationAttributes> implements TrainingEvaluationAttributes {
  public id!: string;
  public training_plan_id?: string;
  public course_id?: string;
  public user_id!: string;
  public evaluator_id?: string;
  public evaluation_type!: 'pre_self' | 'post_self' | 'manager' | 'peer';
  public template_id?: string;
  public dimension_scores!: any[];
  public overall_score?: number;
  public comments?: string;
  public evaluation_time?: Date;
  public is_completed!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

TrainingEvaluation.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    training_plan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    evaluator_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    evaluation_type: {
      type: DataTypes.ENUM('pre_self', 'post_self', 'manager', 'peer'),
      allowNull: false,
    },
    template_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    dimension_scores: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    overall_score: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    comments: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    evaluation_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    is_completed: {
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
    tableName: 'training_evaluations',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['training_plan_id'] },
      { fields: ['user_id'] },
      { fields: ['evaluation_type'] },
      { fields: ['is_completed'] },
      { fields: ['training_plan_id', 'user_id', 'evaluation_type'], unique: true },
    ],
  }
);

export default TrainingEvaluation;
