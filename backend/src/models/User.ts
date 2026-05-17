import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface UserAttributes {
  id: string;
  unified_user_id: string;
  anonymous_ids: string[];
  user_ids: string[];
  register_source?: string;
  register_time?: Date;
  last_active_time?: Date;
  total_visits: number;
  total_duration_seconds: number;
  properties: Record<string, any>;
  tags: string[];
  status: string;
  created_at: Date;
  updated_at: Date;
}

interface UserCreationAttributes extends Optional<UserAttributes, 'id' | 'anonymous_ids' | 'user_ids' | 'total_visits' | 'total_duration_seconds' | 'properties' | 'tags' | 'status' | 'created_at' | 'updated_at'> {}

class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  public id!: string;
  public unified_user_id!: string;
  public anonymous_ids!: string[];
  public user_ids!: string[];
  public register_source?: string;
  public register_time?: Date;
  public last_active_time?: Date;
  public total_visits!: number;
  public total_duration_seconds!: number;
  public properties!: Record<string, any>;
  public tags!: string[];
  public status!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

User.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    unified_user_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
    },
    anonymous_ids: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      defaultValue: [],
    },
    user_ids: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      defaultValue: [],
    },
    register_source: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    register_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    last_active_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    total_visits: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    total_duration_seconds: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    properties: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      defaultValue: [],
    },
    status: {
      type: DataTypes.STRING(16),
      defaultValue: 'active',
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'users',
    timestamps: true,
    underscored: true,
  }
);

export default User;
