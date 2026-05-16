import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';
import { generateId } from '../utils/snowflake';

export class Group extends Model {
  public id!: bigint;
  public conversation_id!: bigint;
  public name!: string;
  public avatar_url!: string | null;
  public announcement!: string | null;
  public owner_id!: bigint;
  public max_members!: number;
  public status!: 'active' | 'dissolved';
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Group.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      defaultValue: () => generateId()
    },
    conversation_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      unique: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    avatar_url: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    announcement: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    owner_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    max_members: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 500
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
      validate: {
        isIn: [['active', 'dissolved']]
      }
    }
  },
  {
    sequelize,
    tableName: 'groups',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

export default Group;