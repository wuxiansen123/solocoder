import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ExperimentUserMappingAttributes {
  id: string;
  experiment_id: string;
  group_id: string;
  unified_user_id: string;
  created_at: Date;
}

interface ExperimentUserMappingCreationAttributes extends Optional<ExperimentUserMappingAttributes, 'id' | 'created_at'> {}

class ExperimentUserMapping extends Model<ExperimentUserMappingAttributes, ExperimentUserMappingCreationAttributes> implements ExperimentUserMappingAttributes {
  public id!: string;
  public experiment_id!: string;
  public group_id!: string;
  public unified_user_id!: string;
  public readonly created_at!: Date;
}

ExperimentUserMapping.init(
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
    group_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'experiment_groups',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    unified_user_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'experiment_user_mappings',
    timestamps: false,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['experiment_id', 'unified_user_id'],
      },
    ],
  }
);

export default ExperimentUserMapping;
