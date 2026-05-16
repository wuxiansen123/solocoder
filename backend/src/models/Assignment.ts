import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AssignmentAttributes {
  id: string;
  course_id: string;
  title: string;
  description: string;
  type: 'document' | 'code' | 'case';
  deadline?: Date;
  max_score: number;
  pass_score: number;
  weight_percentage: number;
  allow_late_submission: boolean;
  late_penalty_percentage: number;
  enable_plagiarism_check: boolean;
  plagiarism_threshold: number;
  attachment_urls?: string[];
  created_by: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface AssignmentCreationAttributes extends Optional<AssignmentAttributes, 'id' | 'created_at' | 'updated_at' | 'max_score' | 'pass_score' | 'weight_percentage' | 'allow_late_submission' | 'late_penalty_percentage' | 'enable_plagiarism_check' | 'plagiarism_threshold'> {}

class Assignment extends Model<AssignmentAttributes, AssignmentCreationAttributes> implements AssignmentAttributes {
  public id!: string;
  public course_id!: string;
  public title!: string;
  public description!: string;
  public type!: 'document' | 'code' | 'case';
  public deadline?: Date;
  public max_score!: number;
  public pass_score!: number;
  public weight_percentage!: number;
  public allow_late_submission!: boolean;
  public late_penalty_percentage!: number;
  public enable_plagiarism_check!: boolean;
  public plagiarism_threshold!: number;
  public attachment_urls?: string[];
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

Assignment.init(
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
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('document', 'code', 'case'),
      allowNull: false,
    },
    deadline: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    max_score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 100,
    },
    pass_score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 60,
    },
    weight_percentage: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 30,
    },
    allow_late_submission: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    late_penalty_percentage: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 10,
    },
    enable_plagiarism_check: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    plagiarism_threshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 80,
    },
    attachment_urls: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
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
    tableName: 'assignments',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
    indexes: [
      { fields: ['course_id'] },
      { fields: ['deadline'] },
      { fields: ['type'] },
    ],
  }
);

export default Assignment;
