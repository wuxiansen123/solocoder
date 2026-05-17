import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface LayoutConfig {
  widgets?: Array<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
}

interface DashboardAttributes {
  id: string;
  name: string;
  description?: string;
  metric_ids: string[];
  layout: LayoutConfig;
  creator_id?: string;
  created_at: Date;
  updated_at: Date;
}

interface DashboardCreationAttributes extends Optional<DashboardAttributes, 'id' | 'metric_ids' | 'layout' | 'created_at' | 'updated_at'> {}

class Dashboard extends Model<DashboardAttributes, DashboardCreationAttributes> implements DashboardAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public metric_ids!: string[];
  public layout!: LayoutConfig;
  public creator_id?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Dashboard.init(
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
    metric_ids: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      defaultValue: [],
    },
    layout: {
      type: DataTypes.JSONB,
      defaultValue: {},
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
    tableName: 'dashboards',
    timestamps: true,
    underscored: true,
  }
);

export default Dashboard;
