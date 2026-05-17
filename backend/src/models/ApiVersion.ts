import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface ApiVersionAttributes {
  id: string;
  routeId: string;
  version: string;
  openApiUrl?: string;
  compatibilityStatus: 'compatible' | 'breaking' | 'unknown';
  deprecationDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiVersionCreationAttributes extends Optional<ApiVersionAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class ApiVersion extends Model<ApiVersionAttributes, ApiVersionCreationAttributes> implements ApiVersionAttributes {
  public id!: string;
  public routeId!: string;
  public version!: string;
  public openApiUrl?: string;
  public compatibilityStatus!: 'compatible' | 'breaking' | 'unknown';
  public deprecationDate?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ApiVersion.init({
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
  version: {
    type: DataTypes.STRING(32),
    allowNull: false
  },
  openApiUrl: {
    type: DataTypes.STRING(1024),
    allowNull: true
  },
  compatibilityStatus: {
    type: DataTypes.ENUM('compatible', 'breaking', 'unknown'),
    defaultValue: 'unknown',
    allowNull: false
  },
  deprecationDate: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  sequelize,
  tableName: 'api_versions',
  timestamps: true,
  indexes: [
    { fields: ['routeId'] },
    { fields: ['version'] },
    { fields: ['deprecationDate'] }
  ]
});

export default ApiVersion;
