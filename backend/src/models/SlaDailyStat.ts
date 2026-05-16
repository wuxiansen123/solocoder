import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export interface ISlaDailyStatAttributes {
  id?: string;
  taskId: string;
  statDate: Date;
  avgLatency?: number;
  minTps?: number;
  maxTps?: number;
  avgTps?: number;
  consistencyPassRate?: number;
  totalViolations?: number;
  createdAt?: Date;
}

class SlaDailyStat extends Model<ISlaDailyStatAttributes> implements ISlaDailyStatAttributes {
  public id!: string;
  public taskId!: string;
  public statDate!: Date;
  public avgLatency!: number;
  public minTps!: number;
  public maxTps!: number;
  public avgTps!: number;
  public consistencyPassRate!: number;
  public totalViolations!: number;
  public readonly createdAt!: Date;
}

SlaDailyStat.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    taskId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'task_id',
      references: {
        model: SyncTask,
        key: 'id',
      },
    },
    statDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: 'stat_date',
    },
    avgLatency: {
      type: DataTypes.DECIMAL,
      defaultValue: 0,
      field: 'avg_latency',
    },
    minTps: {
      type: DataTypes.DECIMAL,
      defaultValue: 0,
      field: 'min_tps',
    },
    maxTps: {
      type: DataTypes.DECIMAL,
      defaultValue: 0,
      field: 'max_tps',
    },
    avgTps: {
      type: DataTypes.DECIMAL,
      defaultValue: 0,
      field: 'avg_tps',
    },
    consistencyPassRate: {
      type: DataTypes.DECIMAL,
      defaultValue: 100,
      field: 'consistency_pass_rate',
    },
    totalViolations: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'total_violations',
    },
  },
  {
    sequelize,
    modelName: 'SlaDailyStat',
    tableName: 'sla_daily_stats',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['task_id', 'stat_date'],
      },
      {
        name: 'idx_sla_date_task_covering',
        fields: ['stat_date', 'task_id', 'avg_latency', 'min_tps', 'avg_tps', 'consistency_pass_rate'],
      },
    ],
  }
);

SlaDailyStat.belongsTo(SyncTask, { as: 'syncTask', foreignKey: 'taskId' });
SyncTask.hasMany(SlaDailyStat, { as: 'slaDailyStats', foreignKey: 'taskId' });

export default SlaDailyStat;
