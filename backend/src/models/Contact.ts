import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';
import { generateId } from '../utils/snowflake';

export class Contact extends Model {
  public id!: bigint;
  public user_id!: bigint;
  public contact_user_id!: bigint;
  public group_name!: string;
  public remark_name!: string | null;
  public is_blocked!: boolean;
  public readonly created_at!: Date;
}

Contact.init(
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
    contact_user_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    group_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: '默认分组'
    },
    remark_name: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    is_blocked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    }
  },
  {
    sequelize,
    tableName: 'contacts',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'contact_user_id']
      }
    ]
  }
);

export default Contact;