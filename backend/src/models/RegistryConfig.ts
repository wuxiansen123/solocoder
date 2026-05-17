import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface AuthConfig {
  enabled: boolean;
  token?: string;
  username?: string;
  password?: string;
}

export interface RegistryConfigAttributes {
  id: string;
  name: string;
  type: 'consul' | 'nacos' | 'eureka' | 'kubernetes';
  endpoints: string[];
  namespace?: string;
  auth: AuthConfig;
  healthCheckInterval: number;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RegistryConfigCreationAttributes extends Optional<RegistryConfigAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class RegistryConfig extends Model<RegistryConfigAttributes, RegistryConfigCreationAttributes> implements RegistryConfigAttributes {
  public id!: string;
  public name!: string;
  public type!: 'consul' | 'nacos' | 'eureka' | 'kubernetes';
  public endpoints!: string[];
  public namespace?: string;
  public auth!: AuthConfig;
  public healthCheckInterval!: number;
  public enabled!: boolean;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

RegistryConfig.init({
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
    type: DataTypes.ENUM('consul', 'nacos', 'eureka', 'kubernetes'),
    allowNull: false
  },
  endpoints: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    allowNull: false
  },
  namespace: {
    type: DataTypes.STRING(255),
    defaultValue: 'default',
    allowNull: true
  },
  auth: {
    type: DataTypes.JSONB,
    defaultValue: { enabled: false },
    allowNull: false
  },
  healthCheckInterval: {
    type: DataTypes.INTEGER,
    defaultValue: 30,
    allowNull: false
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  }
}, {
  sequelize,
  tableName: 'registry_configs',
  timestamps: true,
  indexes: [
    { fields: ['type'] },
    { fields: ['enabled'] }
  ]
});

export default RegistryConfig;
