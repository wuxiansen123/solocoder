import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface TrainingPlanAttributes {
  id: string;
  name: string;
  description?: string;
  cover_url?: string;
  course_ids: string[];
  required_course_count: number;
  optional_course_count: number;
  deadline?: Date;
  is_periodic: boolean;
  period_cycle?: 'monthly' | 'quarterly' | 'yearly';
  target_departments?: string[];
  target_positions?: string[];
  status: 'draft' | 'active' | 'ended';
  created_by: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface TrainingPlanCreationAttributes extends Optional<TrainingPlanAttributes, 'id' | 'created_at' | 'updated_at' | 'course_ids' | 'required_course_count' | 'optional_course_count' | 'is_periodic' | 'status'> {}

class TrainingPlan extends Model<TrainingPlanAttributes, TrainingPlanCreationAttributes> implements TrainingPlanAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public cover_url?: string;
  public course_ids!: string[];
  public required_course_count!: number;
  public optional_course_count!: number;
  public deadline?: Date;
  public is_periodic!: boolean;
  public period_cycle?: 'monthly' | 'quarterly' | 'yearly';
  public target_departments?: string[];
  public target_positions?: string[];
  public status!: 'draft' | 'active' | 'ended';
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

TrainingPlan.init(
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
    cover_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    course_ids: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      allowNull: false,
      defaultValue: [],
    },
    required_course_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    optional_course_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    deadline: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    is_periodic: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    period_cycle: {
      type: DataTypes.ENUM('monthly', 'quarterly', 'yearly'),
      allowNull: true,
    },
    target_departments: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      allowNull: true,
    },
    target_positions: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('draft', 'active', 'ended'),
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
    tableName: 'training_plans',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
  }
);

export default TrainingPlan;
