import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CohortCalculationTempAttributes {
  id: string;
  cohortId: string;
  batchId: string;
  unifiedUserId: string;
  matchedRules: string[];
  calculationStage: 'events' | 'attributes' | 'final';
  createdAt?: Date;
}

interface CohortCalculationTempCreationAttributes
  extends Optional<CohortCalculationTempAttributes, 'id' | 'matchedRules' | 'calculationStage' | 'createdAt'> {}

class CohortCalculationTemp
  extends Model<CohortCalculationTempAttributes, CohortCalculationTempCreationAttributes>
  implements CohortCalculationTempAttributes
{
  public id!: string;
  public cohortId!: string;
  public batchId!: string;
  public unifiedUserId!: string;
  public matchedRules!: string[];
  public calculationStage!: 'events' | 'attributes' | 'final';
  public readonly createdAt!: Date;
}

CohortCalculationTemp.init(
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
    batchId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'batch_id',
    },
    unifiedUserId: {
      type: DataTypes.STRING(64),
      allowNull: false,
      field: 'unified_user_id',
    },
    matchedRules: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: false,
      defaultValue: [],
      field: 'matched_rules',
    },
    calculationStage: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'events',
      field: 'calculation_stage',
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'cohort_calculation_temp',
    timestamps: false,
    indexes: [
      {
        fields: ['cohort_id', 'batch_id'],
      },
      {
        fields: ['batch_id'],
      },
      {
        fields: ['unified_user_id'],
      },
    ],
  }
);

export default CohortCalculationTemp;
