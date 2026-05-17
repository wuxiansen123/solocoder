import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ExperimentAttributes {
  id: string;
  name: string;
  description?: string;
  start_time?: Date;
  end_time?: Date;
  status: string;
  creator_id?: string;
  created_at: Date;
  updated_at: Date;
}

interface ExperimentCreationAttributes extends Optional<ExperimentAttributes, 'id' | 'status' | 'created_at' | 'updated_at'> {}

class Experiment extends Model<ExperimentAttributes, ExperimentCreationAttributes> implements ExperimentAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public start_time?: Date;
  public end_time?: Date;
  public status!: string;
  public creator_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Experiment.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    start_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    end_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(16),
      defaultValue: 'draft',
    },
    creator_id: {
      type: DataTypes.UUID,
      allowNull: true,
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
    tableName: 'experiments',
    timestamps: true,
    underscored: true,
  }
);

export default Experiment;
