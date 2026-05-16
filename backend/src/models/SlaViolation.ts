import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SlaPolicy from './SlaPolicy';
import SyncTask from './SyncTask';

export interface ISlaViolationAttributes {
  id?: string;
  policyId: string;
  taskId: string;
  metricValue: number;
  violationCount?: number;
  notified?: boolean;
  createdAt?: Date;
  resolvedAt?: Date;
}

class SlaViolation extends Model<ISlaViolationAttributes> implements ISlaViolationAttributes {
  public id!: string;
  public policyId!: string;
  public taskId!: string;
  public metricValue!: number;
  public violationCount!: number;
  public notified!: boolean;
  public readonly createdAt!: Date;
  public resolvedAt?: Date;
}

SlaViolation.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    policyId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'policy_id',
      references: {
        model: SlaPolicy,
        key: 'id',
      },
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
    metricValue: {
      type: DataTypes.DECIMAL,
      allowNull: false,
      field: 'metric_value',
    },
    violationCount: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      field: 'violation_count',
    },
    notified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    resolvedAt: {
      type: DataTypes.DATE,
      field: 'resolved_at',
    },
  },
  {
    sequelize,
    modelName: 'SlaViolation',
    tableName: 'sla_violations',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  }
);

SlaViolation.belongsTo(SlaPolicy, { as: 'policy', foreignKey: 'policyId' });
SlaViolation.belongsTo(SyncTask, { as: 'syncTask', foreignKey: 'taskId' });

export default SlaViolation;
