import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CohortMemberAttributes {
  id: string;
  cohort_id: string;
  user_id: string;
  joined_at: Date;
  expired_at?: Date;
}

interface CohortMemberCreationAttributes extends Optional<CohortMemberAttributes, 'id' | 'joined_at'> {}

class CohortMember extends Model<CohortMemberAttributes, CohortMemberCreationAttributes> implements CohortMemberAttributes {
  public id!: string;
  public cohort_id!: string;
  public user_id!: string;
  public readonly joined_at!: Date;
  public expired_at?: Date;
}

CohortMember.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    cohort_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'cohorts',
        key: 'id',
      },
    },
    user_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    joined_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    expired_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'cohort_members',
    timestamps: false,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['cohort_id', 'user_id'],
      },
    ],
  }
);

export default CohortMember;
