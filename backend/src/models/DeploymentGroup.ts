import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import Environment from './Environment';

class DeploymentGroup extends Model {
  public id!: string;
  public env_id!: string;
  public name!: string;
  public description!: string | null;
  public tags!: any;
  public readonly created_at!: Date;
}

DeploymentGroup.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    env_id: {
      type: DataTypes.UUID,
      references: {
        model: 'environments',
        key: 'id',
      },
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    tags: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
  },
  {
    sequelize,
    tableName: 'deployment_groups',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
    indexes: [
      {
        unique: true,
        fields: ['env_id', 'name'],
      },
    ],
  }
);

DeploymentGroup.belongsTo(Environment, { foreignKey: 'env_id' });
Environment.hasMany(DeploymentGroup, { foreignKey: 'env_id' });

export default DeploymentGroup;
