import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface UserLearningPathAttributes {
  id: string;
  user_id: string;
  path_id: string;
  progress_percentage: number;
  status: 'not_started' | 'in_progress' | 'completed';
  started_at?: Date;
  completed_at?: Date;
  created_at: Date;
  updated_at: Date;
}

interface UserLearningPathCreationAttributes extends Optional<UserLearningPathAttributes, 'id' | 'created_at' | 'updated_at' | 'progress_percentage' | 'status'> {}

class UserLearningPath extends Model<UserLearningPathAttributes, UserLearningPathCreationAttributes> implements UserLearningPathAttributes {
  public id!: string;
  public user_id!: string;
  public path_id!: string;
  public progress_percentage!: number;
  public status!: 'not_started' | 'in_progress' | 'completed';
  public started_at?: Date;
  public completed_at?: Date;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

UserLearningPath.init(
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
    path_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    progress_percentage: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM('not_started', 'in_progress', 'completed'),
      allowNull: false,
      defaultValue: 'not_started',
    },
    started_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: true,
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
    tableName: 'user_learning_paths',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['user_id'] },
      { fields: ['path_id'] },
      { fields: ['user_id', 'path_id'], unique: true },
    ],
  }
);

export default UserLearningPath;
