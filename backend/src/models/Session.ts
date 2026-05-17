import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface SessionAttributes {
  id: string;
  unified_user_id: string;
  session_start: Date;
  session_end: Date;
  duration_seconds: number;
  event_count: number;
  device_type?: string;
  entry_page?: string;
  exit_page?: string;
  created_at: Date;
}

interface SessionCreationAttributes extends Optional<SessionAttributes, 'id' | 'duration_seconds' | 'event_count' | 'created_at'> {}

class Session extends Model<SessionAttributes, SessionCreationAttributes> implements SessionAttributes {
  public id!: string;
  public unified_user_id!: string;
  public session_start!: Date;
  public session_end!: Date;
  public duration_seconds!: number;
  public event_count!: number;
  public device_type?: string;
  public entry_page?: string;
  public exit_page?: string;
  public readonly created_at!: Date;
}

Session.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    unified_user_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    session_start: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    session_end: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    duration_seconds: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    event_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    device_type: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    entry_page: {
      type: DataTypes.STRING(256),
      allowNull: true,
    },
    exit_page: {
      type: DataTypes.STRING(256),
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'sessions',
    timestamps: false,
    underscored: true,
  }
);

export default Session;
