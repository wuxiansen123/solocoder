import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface CircuitBreakerConfig {
  enabled: boolean;
  errorThreshold: number;
  halfOpenAfterMs: number;
}

export interface RateLimitConfig {
  enabled: boolean;
  qps: number;
  dimension: 'ip' | 'user' | 'app';
}

export interface VersionStrategy {
  type: 'url_prefix' | 'header';
  headerName?: string;
}

export interface RouteAttributes {
  id: string;
  name: string;
  domain?: string;
  pathPrefix: string;
  targetUrl: string;
  lbStrategy: 'round_robin' | 'least_conn' | 'ip_hash';
  timeoutMs: number;
  retryCount: number;
  circuitBreaker: CircuitBreakerConfig;
  rateLimit: RateLimitConfig;
  plugins: string[];
  priority: number;
  enabled: boolean;
  apiVersion?: string;
  deprecatedAt?: Date;
  versionStrategy?: VersionStrategy;
  prewarmEnabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RouteCreationAttributes extends Optional<RouteAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class Route extends Model<RouteAttributes, RouteCreationAttributes> implements RouteAttributes {
  public id!: string;
  public name!: string;
  public domain?: string;
  public pathPrefix!: string;
  public targetUrl!: string;
  public lbStrategy!: 'round_robin' | 'least_conn' | 'ip_hash';
  public timeoutMs!: number;
  public retryCount!: number;
  public circuitBreaker!: CircuitBreakerConfig;
  public rateLimit!: RateLimitConfig;
  public plugins!: string[];
  public priority!: number;
  public enabled!: boolean;
  public apiVersion?: string;
  public deprecatedAt?: Date;
  public versionStrategy?: VersionStrategy;
  public prewarmEnabled?: boolean;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Route.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  domain: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  pathPrefix: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  targetUrl: {
    type: DataTypes.STRING(1024),
    allowNull: false
  },
  lbStrategy: {
    type: DataTypes.ENUM('round_robin', 'least_conn', 'ip_hash'),
    defaultValue: 'round_robin',
    allowNull: false
  },
  timeoutMs: {
    type: DataTypes.INTEGER,
    defaultValue: 30000,
    allowNull: false
  },
  retryCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  circuitBreaker: {
    type: DataTypes.JSONB,
    defaultValue: {
      enabled: false,
      errorThreshold: 50,
      halfOpenAfterMs: 30000
    },
    allowNull: false
  },
  rateLimit: {
    type: DataTypes.JSONB,
    defaultValue: {
      enabled: false,
      qps: 100,
      dimension: 'ip'
    },
    allowNull: false
  },
  plugins: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    defaultValue: [],
    allowNull: false
  },
  priority: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  },
  apiVersion: {
    type: DataTypes.STRING(32),
    allowNull: true
  },
  deprecatedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  versionStrategy: {
    type: DataTypes.JSONB,
    defaultValue: { type: 'url_prefix' },
    allowNull: true
  },
  prewarmEnabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false
  }
}, {
  sequelize,
  tableName: 'routes',
  timestamps: true,
  indexes: [
    { fields: ['domain'] },
    { fields: ['pathPrefix'] },
    { fields: ['priority'] },
    { fields: ['enabled'] }
  ]
});

export default Route;
