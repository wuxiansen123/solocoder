import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface ServiceInstanceAttributes {
  id: string;
  registryId: string;
  serviceName: string;
  instanceId: string;
  host: string;
  port: number;
  metadata?: Record<string, any>;
  healthy: boolean;
  lastHeartbeat?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceInstanceCreationAttributes extends Optional<ServiceInstanceAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class ServiceInstance extends Model<ServiceInstanceAttributes, ServiceInstanceCreationAttributes> implements ServiceInstanceAttributes {
  public id!: string;
  public registryId!: string;
  public serviceName!: string;
  public instanceId!: string;
  public host!: string;
  public port!: number;
  public metadata?: Record<string, any>;
  public healthy!: boolean;
  public lastHeartbeat?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ServiceInstance.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  registryId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'registry_configs',
      key: 'id'
    }
  },
  serviceName: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  instanceId: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  host: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  metadata: {
    type: DataTypes.JSONB,
    defaultValue: {},
    allowNull: true
  },
  healthy: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  },
  lastHeartbeat: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  sequelize,
  tableName: 'service_instances',
  timestamps: true,
  indexes: [
    { fields: ['serviceName'] },
    { fields: ['instanceId'], unique: true },
    { fields: ['healthy'] }
  ]
});

export default ServiceInstance;
