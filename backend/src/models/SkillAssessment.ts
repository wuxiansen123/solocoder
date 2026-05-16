import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface SkillAssessmentAttributes {
  id: string;
  user_id: string;
  skill_name: string;
  current_score: number;
  target_score?: number;
  assessment_source: 'self' | 'manager' | 'system' | 'exam';
  assessed_by?: string;
  last_updated_at: Date;
  created_at: Date;
}

interface SkillAssessmentCreationAttributes extends Optional<SkillAssessmentAttributes, 'id' | 'created_at' | 'last_updated_at'> {}

class SkillAssessment extends Model<SkillAssessmentAttributes, SkillAssessmentCreationAttributes> implements SkillAssessmentAttributes {
  public id!: string;
  public user_id!: string;
  public skill_name!: string;
  public current_score!: number;
  public target_score?: number;
  public assessment_source!: 'self' | 'manager' | 'system' | 'exam';
  public assessed_by?: string;
  public last_updated_at!: Date;
  public readonly created_at!: Date;
}

SkillAssessment.init(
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
    skill_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    current_score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 0, max: 5 },
    },
    target_score: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: { min: 0, max: 5 },
    },
    assessment_source: {
      type: DataTypes.ENUM('self', 'manager', 'system', 'exam'),
      allowNull: false,
    },
    assessed_by: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    last_updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'skill_assessments',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
    indexes: [
      { fields: ['user_id'] },
      { fields: ['skill_name'] },
      { fields: ['user_id', 'skill_name'], unique: true },
    ],
  }
);

export default SkillAssessment;
