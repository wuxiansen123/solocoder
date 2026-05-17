import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CollectTaskAttributes {
  id: string;
  name: string;
  type: 'file' | 'tcp' | 'http';
  pathPattern: string;
  kafkaTopic: string;
  parseRuleId?: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface CollectTaskCreationAttributes extends Optional<CollectTaskAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class CollectTask extends Model<CollectTaskAttributes, CollectTaskCreationAttributes> implements CollectTaskAttributes {
  public id!: string;
  public name!: string;
  public type!: 'file' | 'tcp' | 'http';
  public pathPattern!: string;
  public kafkaTopic!: string;
  public parseRuleId?: string;
  public enabled!: boolean;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

CollectTask.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    type: {
      type: DataTypes.ENUM('file', 'tcp', 'http'),
      allowNull: false
    },
    pathPattern: {
      type: DataTypes.STRING(500),
      allowNull: false
    },
    kafkaTopic: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    parseRuleId: {
      type: DataTypes.UUID,
      allowNull: true
    },
    enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  },
  {
    sequelize,
    tableName: 'collect_tasks',
    timestamps: true
  }
);

export default CollectTask;
