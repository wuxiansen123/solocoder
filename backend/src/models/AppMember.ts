import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import App from './App';
import User from './User';

class AppMember extends Model {
  public id!: string;
  public app_id!: string;
  public user_id!: string;
  public role!: 'admin' | 'owner' | 'approver' | 'viewer';
  public readonly created_at!: Date;
}

AppMember.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    app_id: {
      type: DataTypes.UUID,
      references: {
        model: 'apps',
        key: 'id',
      },
      allowNull: false,
    },
    user_id: {
      type: DataTypes.UUID,
      references: {
        model: 'users',
        key: 'id',
      },
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('admin', 'owner', 'approver', 'viewer'),
      defaultValue: 'viewer',
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'app_members',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
    indexes: [
      {
        unique: true,
        fields: ['app_id', 'user_id'],
      },
    ],
  }
);

AppMember.belongsTo(App, { foreignKey: 'app_id' });
AppMember.belongsTo(User, { foreignKey: 'user_id' });
App.hasMany(AppMember, { foreignKey: 'app_id' });
User.hasMany(AppMember, { foreignKey: 'user_id' });

export default AppMember;
