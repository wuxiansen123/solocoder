import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';
import { generateId } from '../utils/snowflake';

export class OfflineMessage extends Model {
  public id!: bigint;
  public user_id!: bigint;
  public message_id!: bigint;
  public readonly created_at!: Date;
}

OfflineMessage.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      defaultValue: () => generateId()
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    message_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    }
  },
  {
    sequelize,
    tableName: 'offline_messages',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false
  }
);

export default OfflineMessage;