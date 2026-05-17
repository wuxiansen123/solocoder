import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface MatchCondition {
  type: 'header' | 'cookie' | 'ip' | 'userId' | 'percentage';
  field?: string;
  operator: 'equals' | 'contains' | 'regex' | 'range' | 'greater' | 'less';
  value: string | string[] | number;
}

export interface MonitorConfig {
  enabled: boolean;
  errorThreshold: number;
  metricWindowSeconds: number;
}

export interface CanaryRuleAttributes {
  id: string;
  routeId: string;
  name: string;
  versionTag: string;
  trafficPercent: number;
  targetUrl?: string;
  serviceName?: string;
  matchConditions: MatchCondition[];
  monitorConfig: MonitorConfig;
  status: 'draft' | 'running' | 'paused' | 'rolledback';
  rollbackStatus?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CanaryRuleCreationAttributes extends Optional<CanaryRuleAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class CanaryRule extends Model<CanaryRuleAttributes, CanaryRuleCreationAttributes> implements CanaryRuleAttributes {
  public id!: string;
  public routeId!: string;
  public name!: string;
  public versionTag!: string;
  public trafficPercent!: number;
  public targetUrl?: string;
  public serviceName?: string;
  public matchConditions!: MatchCondition[];
  public monitorConfig!: MonitorConfig;
  public status!: 'draft' | 'running' | 'paused' | 'rolledback';
  public rollbackStatus?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

CanaryRule.init({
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
  name: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  versionTag: {
    type: DataTypes.STRING(64),
    allowNull: false
  },
  trafficPercent: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: 0,
      max: 100
    }
  },
  targetUrl: {
    type: DataTypes.STRING(1024),
    allowNull: true
  },
  serviceName: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  matchConditions: {
    type: DataTypes.JSONB,
    defaultValue: [],
    allowNull: false
  },
  monitorConfig: {
    type: DataTypes.JSONB,
    defaultValue: {
      enabled: false,
      errorThreshold: 5,
      metricWindowSeconds: 60
    },
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('draft', 'running', 'paused', 'rolledback'),
    defaultValue: 'draft',
    allowNull: false
  },
  rollbackStatus: {
    type: DataTypes.TEXT,
    allowNull: true
  }
}, {
  sequelize,
  tableName: 'canary_rules',
  timestamps: true,
  indexes: [
    { fields: ['routeId'] },
    { fields: ['status'] },
    { fields: ['versionTag'] }
  ]
});

export default CanaryRule;
