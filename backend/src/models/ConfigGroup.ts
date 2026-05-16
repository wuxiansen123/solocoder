import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import App from './App';

class ConfigGroup extends Model {
  public id!: string;
  public app_id!: string;
  public name!: string;
  public description!: string | null;
  public sort_order!: number;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ConfigGroup.init(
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
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    sort_order: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  },
  {
    sequelize,
    tableName: 'config_groups',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        unique: true,
        fields: ['app_id', 'name'],
      },
    ],
  }
);

ConfigGroup.belongsTo(App, { foreignKey: 'app_id' });
App.hasMany(ConfigGroup, { foreignKey: 'app_id' });

export default ConfigGroup;
