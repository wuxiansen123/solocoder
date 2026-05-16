import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';
import { generateId } from '../utils/snowflake';

export class GroupMember extends Model {
  public id!: bigint;
  public group_id!: bigint;
  public user_id!: bigint;
  public role!: 'owner' | 'admin' | 'member';
  public mute_expire_at!: Date | null;
  public readonly joined_at!: Date;
}

GroupMember.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      defaultValue: () => generateId()
    },
    group_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    role: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'member',
      validate: {
        isIn: [['owner', 'admin', 'member']]
      }
    },
    mute_expire_at: {
      type: DataTypes.DATE,
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'group_members',
    timestamps: true,
    createdAt: 'joined_at',
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ['group_id', 'user_id']
      }
    ]
  }
);

export default GroupMember;