import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface FunnelStep {
  name: string;
  eventName: string;
  condition?: Record<string, any>;
}

interface FunnelAttributes {
  id: string;
  name: string;
  description?: string;
  steps: FunnelStep[];
  time_window_minutes: number;
  creator_id?: string;
  created_at: Date;
  updated_at: Date;
}

interface FunnelCreationAttributes extends Optional<FunnelAttributes, 'id' | 'steps' | 'time_window_minutes' | 'created_at' | 'updated_at'> {}

class Funnel extends Model<FunnelAttributes, FunnelCreationAttributes> implements FunnelAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public steps!: FunnelStep[];
  public time_window_minutes!: number;
  public creator_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Funnel.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    steps: {
      type: DataTypes.JSONB,
      defaultValue: [],
    },
    time_window_minutes: {
      type: DataTypes.INTEGER,
      defaultValue: 60,
    },
    creator_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'funnels',
    timestamps: true,
    underscored: true,
  }
);

export default Funnel;
