import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import ConsistencyCheck from './ConsistencyCheck';

export type DiffType = 'source_only' | 'target_only' | 'data_mismatch';

export interface ICheckDifferenceAttributes {
  id?: string;
  checkId: string;
  diffType: DiffType;
  primaryKeyValue: string;
  sourceData?: Record<string, any>;
  targetData?: Record<string, any>;
  diffFields?: Array<{ field: string; sourceValue: any; targetValue: any }>;
  nullFieldMismatch?: boolean;
  repaired?: boolean;
  createdAt?: Date;
}

class CheckDifference extends Model<ICheckDifferenceAttributes> implements ICheckDifferenceAttributes {
  public id!: string;
  public checkId!: string;
  public diffType!: DiffType;
  public primaryKeyValue!: string;
  public sourceData?: Record<string, any>;
  public targetData?: Record<string, any>;
  public diffFields?: Array<{ field: string; sourceValue: any; targetValue: any }>;
  public repaired!: boolean;
  public readonly createdAt!: Date;
}

CheckDifference.init(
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
    diffType: {
      type: DataTypes.ENUM('source_only', 'target_only', 'data_mismatch'),
      allowNull: false,
      field: 'diff_type',
    },
    primaryKeyValue: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'primary_key_value',
    },
    sourceData: {
      type: DataTypes.JSONB,
      field: 'source_data',
    },
    targetData: {
      type: DataTypes.JSONB,
      field: 'target_data',
    },
    diffFields: {
      type: DataTypes.JSONB,
      field: 'diff_fields',
    },
    nullFieldMismatch: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'null_field_mismatch',
    },
    repaired: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: 'CheckDifference',
    tableName: 'check_differences',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  }
);

CheckDifference.belongsTo(ConsistencyCheck, { as: 'check', foreignKey: 'checkId' });
ConsistencyCheck.hasMany(CheckDifference, { as: 'differences', foreignKey: 'checkId' });

export default CheckDifference;
