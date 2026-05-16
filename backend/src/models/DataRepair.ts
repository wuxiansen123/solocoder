import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import ConsistencyCheck from './ConsistencyCheck';

export type RepairType = 'insert' | 'delete' | 'update' | 'auto';
export type RepairStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface IDataRepairAttributes {
  id?: string;
  checkId: string;
  repairType: RepairType;
  affectedRows?: number;
  successRows?: number;
  failedRows?: number;
  backupTableName?: string;
  status?: RepairStatus;
  errorMessage?: string;
  startTime?: Date;
  endTime?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

class DataRepair extends Model<IDataRepairAttributes> implements IDataRepairAttributes {
  public id!: string;
  public checkId!: string;
  public repairType!: RepairType;
  public affectedRows!: number;
  public successRows!: number;
  public failedRows!: number;
  public backupTableName?: string;
  public status!: RepairStatus;
  public errorMessage?: string;
  public startTime?: Date;
  public endTime?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

DataRepair.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    checkId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'check_id',
      references: {
        model: ConsistencyCheck,
        key: 'id',
      },
    },
    repairType: {
      type: DataTypes.ENUM('insert', 'delete', 'update', 'auto'),
      allowNull: false,
      field: 'repair_type',
    },
    affectedRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'affected_rows',
    },
    successRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'success_rows',
    },
    failedRows: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      field: 'failed_rows',
    },
    backupTableName: {
      type: DataTypes.STRING(255),
      field: 'backup_table_name',
    },
    status: {
      type: DataTypes.ENUM('pending', 'running', 'completed', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      field: 'error_message',
    },
    startTime: {
      type: DataTypes.DATE,
      field: 'start_time',
    },
    endTime: {
      type: DataTypes.DATE,
      field: 'end_time',
    },
  },
  {
    sequelize,
    modelName: 'DataRepair',
    tableName: 'data_repairs',
    timestamps: true,
    underscored: true,
  }
);

DataRepair.belongsTo(ConsistencyCheck, { as: 'check', foreignKey: 'checkId' });
ConsistencyCheck.hasMany(DataRepair, { as: 'repairs', foreignKey: 'checkId' });

export default DataRepair;
