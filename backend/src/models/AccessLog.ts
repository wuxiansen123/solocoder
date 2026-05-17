import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface AccessLogAttributes {
  id: string;
  routeId?: string;
  requestPath: string;
  requestMethod: string;
  statusCode: number;
  clientIp: string;
  responseTimeMs: number;
  upstreamResponseTimeMs?: number;
  requestBodySizeBytes?: number;
  responseBodySizeBytes?: number;
  userAgent?: string;
  traceId: string;
  timestamp: Date;
}

export interface AccessLogCreationAttributes extends Optional<AccessLogAttributes, 'id'> {}

class AccessLog extends Model<AccessLogAttributes, AccessLogCreationAttributes> implements AccessLogAttributes {
  public id!: string;
  public routeId?: string;
  public requestPath!: string;
  public requestMethod!: string;
  public statusCode!: number;
  public clientIp!: string;
  public responseTimeMs!: number;
  public upstreamResponseTimeMs?: number;
  public requestBodySizeBytes?: number;
  public responseBodySizeBytes?: number;
  public userAgent?: string;
  public traceId!: string;
  public timestamp!: Date;
}

AccessLog.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  routeId: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'routes',
      key: 'id'
    }
  },
  requestPath: {
    type: DataTypes.STRING(2048),
    allowNull: false
  },
  requestMethod: {
    type: DataTypes.STRING(16),
    allowNull: false
  },
  statusCode: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  clientIp: {
    type: DataTypes.STRING(64),
    allowNull: false
  },
  responseTimeMs: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  upstreamResponseTimeMs: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  requestBodySizeBytes: {
    type: DataTypes.BIGINT,
    allowNull: true
  },
  responseBodySizeBytes: {
    type: DataTypes.BIGINT,
    allowNull: true
  },
  userAgent: {
    type: DataTypes.STRING(1024),
    allowNull: true
  },
  traceId: {
    type: DataTypes.STRING(64),
    allowNull: false
  },
  timestamp: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    allowNull: false
  }
}, {
  sequelize,
  tableName: 'access_logs',
  timestamps: false,
  indexes: [
    { fields: ['routeId'] },
    { fields: ['timestamp'] },
    { fields: ['clientIp'] },
    { fields: ['statusCode'] },
    { fields: ['traceId'] }
  ]
});

export default AccessLog;
