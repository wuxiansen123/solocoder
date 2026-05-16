import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface SkillMatrixAttributes {
  id: string;
  position_name: string;
  position_level: 'junior' | 'intermediate' | 'senior' | 'expert';
  department_id?: string;
  skills: any[];
  description?: string;
  is_active: boolean;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface SkillMatrixCreationAttributes extends Optional<SkillMatrixAttributes, 'id' | 'created_at' | 'updated_at' | 'skills' | 'is_active'> {}

class SkillMatrix extends Model<SkillMatrixAttributes, SkillMatrixCreationAttributes> implements SkillMatrixAttributes {
  public id!: string;
  public position_name!: string;
  public position_level!: 'junior' | 'intermediate' | 'senior' | 'expert';
  public department_id?: string;
  public skills!: any[];
  public description?: string;
  public is_active!: boolean;
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

SkillMatrix.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    position_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    position_level: {
      type: DataTypes.ENUM('junior', 'intermediate', 'senior', 'expert'),
      allowNull: false,
    },
    department_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    skills: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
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
    tableName: 'skill_matrix',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
    indexes: [
      { fields: ['position_name', 'position_level'] },
      { fields: ['department_id'] },
      { fields: ['is_active'] },
    ],
  }
);

export default SkillMatrix;
