import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import DataConsistencyReport from './DataConsistencyReport';

export interface IDataConsistencyDetailAttributes {
  id?: string;
  reportId: string;
  primaryKey: string;
  type: 'mismatch' | 'missing_in_target' | 'missing_in_source';
  sourceData?: any;
  targetData?: any;
  diffColumns?: string[];
  createdAt?: Date;
}

class DataConsistencyDetail extends Model<IDataConsistencyDetailAttributes>
  implements IDataConsistencyDetailAttributes {
  public id!: string;
  public reportId!: string;
  public primaryKey!: string;
  public type!: 'mismatch' | 'missing_in_target' | 'missing_in_source';
  public sourceData?: any;
  public targetData?: any;
  public diffColumns?: string[];
  public readonly createdAt!: Date;
}

DataConsistencyDetail.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    reportId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'report_id',
      references: {
        model: DataConsistencyReport,
        key: 'id',
      },
    },
    primaryKey: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'primary_key',
    },
    type: {
      type: DataTypes.ENUM('mismatch', 'missing_in_target', 'missing_in_source'),
      allowNull: false,
    },
    sourceData: {
      type: DataTypes.JSONB,
      field: 'source_data',
    },
    targetData: {
      type: DataTypes.JSONB,
      field: 'target_data',
    },
    diffColumns: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      field: 'diff_columns',
    },
  },
  {
    sequelize,
    modelName: 'DataConsistencyDetail',
    tableName: 'data_consistency_details',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      {
        fields: ['report_id'],
      },
      {
        fields: ['primary_key'],
      },
    ],
  }
);

DataConsistencyDetail.belongsTo(DataConsistencyReport, {
  as: 'report',
  foreignKey: 'reportId',
});

DataConsistencyReport.hasMany(DataConsistencyDetail, {
  as: 'details',
  foreignKey: 'reportId',
});

export default DataConsistencyDetail;
