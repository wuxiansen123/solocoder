import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

class ConsistencyCheckReport extends Model {
  public id!: string;
  public group_id!: string;
  public baseline_config!: any;
  public cluster_statuses!: any;
  public overall_consistency_rate!: number;
  public check_time!: Date;
  public readonly created_at!: Date;
}

ConsistencyCheckReport.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  group_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'cluster_groups',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  baseline_config: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  cluster_statuses: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  overall_consistency_rate: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
  },
  check_time: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  sequelize,
  modelName: 'ConsistencyCheckReport',
  tableName: 'consistency_check_reports',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

export default ConsistencyCheckReport;
