import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import User from './User';

class App extends Model {
  public id!: string;
  public app_id!: string;
  public name!: string;
  public description!: string | null;
  public owner_id!: string | null;
  public status!: 'active' | 'archived';
  public health_status!: 'healthy' | 'degraded' | 'offline' | 'unknown';
  public last_publish_time!: Date | null;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

App.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    app_id: {
      type: DataTypes.STRING(100),
      unique: true,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    owner_id: {
      type: DataTypes.UUID,
      references: {
        model: 'users',
        key: 'id',
      },
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'archived'),
      defaultValue: 'active',
    },
    health_status: {
      type: DataTypes.ENUM('healthy', 'degraded', 'offline', 'unknown'),
      defaultValue: 'unknown',
    },
    last_publish_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'apps',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

App.belongsTo(User, { foreignKey: 'owner_id', as: 'owner' });
User.hasMany(App, { foreignKey: 'owner_id' });

export default App;
