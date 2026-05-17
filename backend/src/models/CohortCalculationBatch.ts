import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CohortCalculationBatchAttributes {
  id: string;
  cohortId: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  stage: 'initializing' | 'events' | 'attributes' | 'committing';
  totalUsersEstimated: number;
  totalUsersProcessed: number;
  errorMessage?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdAt?: Date;
}

interface CohortCalculationBatchCreationAttributes
  extends Optional<
    CohortCalculationBatchAttributes,
    | 'id'
    | 'status'
    | 'stage'
    | 'totalUsersEstimated'
    | 'totalUsersProcessed'
    | 'startedAt'
    | 'createdAt'
  > {}

class CohortCalculationBatch
  extends Model<CohortCalculationBatchAttributes, CohortCalculationBatchCreationAttributes>
  implements CohortCalculationBatchAttributes
{
  public id!: string;
  public cohortId!: string;
  public status!: 'running' | 'completed' | 'failed' | 'cancelled';
  public stage!: 'initializing' | 'events' | 'attributes' | 'committing';
  public totalUsersEstimated!: number;
  public totalUsersProcessed!: number;
  public errorMessage?: string;
  public startedAt!: Date;
  public completedAt?: Date;
  public readonly createdAt!: Date;
}

CohortCalculationBatch.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    cohortId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'cohorts',
        key: 'id',
      },
      onDelete: 'CASCADE',
      field: 'cohort_id',
    },
    status: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'running',
    },
    stage: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'initializing',
    },
    totalUsersEstimated: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'total_users_estimated',
    },
    totalUsersProcessed: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'total_users_processed',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'started_at',
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'completed_at',
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'cohort_calculation_batches',
    timestamps: false,
    indexes: [
      {
        fields: ['cohort_id'],
      },
      {
        fields: ['status'],
      },
    ],
  }
);

export default CohortCalculationBatch;
