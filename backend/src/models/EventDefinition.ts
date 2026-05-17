import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface EventDefinitionAttributes {
  id: string;
  name: string;
  display_name: string;
  description?: string;
  properties_schema: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

interface EventDefinitionCreationAttributes extends Optional<EventDefinitionAttributes, 'id' | 'properties_schema' | 'created_at' | 'updated_at'> {}

class EventDefinition extends Model<EventDefinitionAttributes, EventDefinitionCreationAttributes> implements EventDefinitionAttributes {
  public id!: string;
  public name!: string;
  public display_name!: string;
  public description?: string;
  public properties_schema!: Record<string, any>;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

EventDefinition.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    name: {
      type: DataTypes.STRING(128),
      allowNull: false,
      unique: true,
    },
    display_name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    properties_schema: {
      type: DataTypes.JSONB,
      defaultValue: {},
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
    tableName: 'event_definitions',
    timestamps: true,
    underscored: true,
  }
);

export default EventDefinition;
