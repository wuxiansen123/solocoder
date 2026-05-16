import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';
import { generateId } from '../utils/snowflake';

export class Department extends Model {
  public id!: bigint;
  public name!: string;
  public parent_id!: bigint | null;
  public leader_id!: bigint | null;
  public sort_order!: number;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Department.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      defaultValue: () => generateId()
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    parent_id: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    leader_id: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  },
  {
    sequelize,
    tableName: 'departments',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

export default Department;