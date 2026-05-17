import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface MirrorRuleAttributes {
  id: string;
  routeId: string;
  mirrorTarget: string;
  mirrorPercent: number;
  filters?: Record<string, any>;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MirrorRuleCreationAttributes extends Optional<MirrorRuleAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class MirrorRule extends Model<MirrorRuleAttributes, MirrorRuleCreationAttributes> implements MirrorRuleAttributes {
  public id!: string;
  public routeId!: string;
  public mirrorTarget!: string;
  public mirrorPercent!: number;
  public filters?: Record<string, any>;
  public enabled!: boolean;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

MirrorRule.init({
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
  mirrorTarget: {
    type: DataTypes.STRING(1024),
    allowNull: false
  },
  mirrorPercent: {
    type: DataTypes.INTEGER,
    defaultValue: 100,
    allowNull: false
  },
  filters: {
    type: DataTypes.JSONB,
    defaultValue: {},
    allowNull: true
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false
  }
}, {
  sequelize,
  tableName: 'mirror_rules',
  timestamps: true,
  indexes: [
    { fields: ['routeId'] },
    { fields: ['enabled'] }
  ]
});

export default MirrorRule;
