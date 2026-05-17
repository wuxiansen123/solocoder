import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ExperimentGroupAttributes {
  id: string;
  experiment_id: string;
  name: string;
  description?: string;
  group_type: string;
  user_count: number;
  created_at: Date;
  updated_at: Date;
}

interface ExperimentGroupCreationAttributes extends Optional<ExperimentGroupAttributes, 'id' | 'group_type' | 'user_count' | 'created_at' | 'updated_at'> {}

class ExperimentGroup extends Model<ExperimentGroupAttributes, ExperimentGroupCreationAttributes> implements ExperimentGroupAttributes {
  public id!: string;
  public experiment_id!: string;
  public name!: string;
  public description?: string;
  public group_type!: string;
  public user_count!: number;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ExperimentGroup.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    experiment_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'experiments',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    group_type: {
      type: DataTypes.STRING(16),
      defaultValue: 'treatment',
    },
    user_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'experiment_groups',
    timestamps: true,
    underscored: true,
  }
);

export default ExperimentGroup;
