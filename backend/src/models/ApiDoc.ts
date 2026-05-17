import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface ApiDocAttributes {
  id: string;
  routeId: string;
  versionId: string;
  openapi: Record<string, any>;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiDocCreationAttributes extends Optional<ApiDocAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class ApiDoc extends Model<ApiDocAttributes, ApiDocCreationAttributes> implements ApiDocAttributes {
  public id!: string;
  public routeId!: string;
  public versionId!: string;
  public openapi!: Record<string, any>;
  public lastSyncedAt!: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ApiDoc.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  routeId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'routes',
      key: 'id'
    }
  },
  versionId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'api_versions',
      key: 'id'
    }
  },
  openapi: {
    type: DataTypes.JSONB,
    allowNull: false
  },
  lastSyncedAt: {
    type: DataTypes.DATE,
    allowNull: false
  }
}, {
  sequelize,
  tableName: 'api_docs',
  timestamps: true,
  indexes: [
    { fields: ['routeId'] },
    { fields: ['versionId'] }
  ]
});

export default ApiDoc;
