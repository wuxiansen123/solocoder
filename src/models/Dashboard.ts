import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface Panel {
  id: string;
  type: 'time_series' | 'top_n' | 'count_card' | 'pie_chart' | 'table';
  title: string;
  query: {
    field?: string;
    metric?: string;
    filters?: Array<{ field: string; operator: string; value: string }>;
    interval?: string;
    size?: number;
  };
  position: { x: number; y: number };
  size: { w: number; h: number };
}

interface DashboardAttributes {
  id: string;
  name: string;
  description?: string;
  layout: {
    panels: Panel[];
  };
  refreshInterval: number;
  creatorId?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface DashboardCreationAttributes extends Optional<DashboardAttributes, 'id' | 'createdAt' | 'updatedAt' | 'refreshInterval'> {}

class Dashboard extends Model<DashboardAttributes, DashboardCreationAttributes> implements DashboardAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public layout!: { panels: Panel[] };
  public refreshInterval!: number;
  public creatorId?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Dashboard.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    layout: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: { panels: [] }
    },
    refreshInterval: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 60
    },
    creatorId: {
      type: DataTypes.UUID,
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'dashboards',
    timestamps: true
  }
);

export default Dashboard;
