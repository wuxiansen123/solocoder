import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import DataRepair from './DataRepair';

export type ErrorType = 'constraint_violation' | 'data_integrity' | 'connection_error' | 'unknown';

export interface IRepairErrorAttributes {
  id?: string;
  repairId: string;
  primaryKeyValue: string;
  errorType: ErrorType;
  errorMessage: string;
  errorDetails?: Record<string, any>;
  retryCount?: number;
  resolved?: boolean;
  createdAt?: Date;
}

class RepairError extends Model<IRepairErrorAttributes> implements IRepairErrorAttributes {
  public id!: string;
  public repairId!: string;
  public primaryKeyValue!: string;
  public errorType!: ErrorType;
  public errorMessage!: string;
  public errorDetails?: Record<string, any>;
  public retryCount!: number;
  public resolved!: boolean;
  public readonly createdAt!: Date;
}

RepairError.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    repairId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'repair_id',
      references: {
        model: DataRepair,
        key: 'id',
      },
    },
    primaryKeyValue: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'primary_key_value',
    },
    errorType: {
      type: DataTypes.ENUM('constraint_violation', 'data_integrity', 'connection_error', 'unknown'),
      allowNull: false,
      field: 'error_type',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'error_message',
    },
    errorDetails: {
      type: DataTypes.JSONB,
      field: 'error_details',
    },
    retryCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'retry_count',
    },
    resolved: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: 'RepairError',
    tableName: 'repair_errors',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      {
        fields: ['repair_id'],
      },
      {
        fields: ['primary_key_value'],
      },
      {
        fields: ['resolved'],
      },
    ],
  }
);

RepairError.belongsTo(DataRepair, { as: 'repair', foreignKey: 'repairId' });
DataRepair.hasMany(RepairError, { as: 'errors', foreignKey: 'repairId' });

export default RepairError;
