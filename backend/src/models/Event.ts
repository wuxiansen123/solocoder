import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface EventAttributes {
  id: string;
  event_name: string;
  user_id?: string;
  anonymous_id?: string;
  properties: Record<string, any>;
  device: Record<string, any>;
  page: Record<string, any>;
  client_ip?: string;
  event_time: Date;
  created_at: Date;
}

interface EventCreationAttributes extends Optional<EventAttributes, 'id' | 'properties' | 'device' | 'page' | 'created_at'> {}

class Event extends Model<EventAttributes, EventCreationAttributes> implements EventAttributes {
  public id!: string;
  public event_name!: string;
  public user_id?: string;
  public anonymous_id?: string;
  public properties!: Record<string, any>;
  public device!: Record<string, any>;
  public page!: Record<string, any>;
  public client_ip?: string;
  public event_time!: Date;
  public readonly created_at!: Date;
}

Event.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    event_name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    anonymous_id: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    properties: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    device: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    page: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    client_ip: {
      type: DataTypes.STRING(45),
      allowNull: true,
    },
    event_time: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'events',
    timestamps: false,
    underscored: true,
  }
);

export default Event;
