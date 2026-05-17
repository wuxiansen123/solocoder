import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AlertEventAttributes {
  id: string;
  ruleId: string;
  ruleName: string;
  queryResult: object;
  triggeredAt: Date;
  notified: boolean;
  notifiedAt?: Date;
  createdAt: Date;
}

interface AlertEventCreationAttributes extends Optional<AlertEventAttributes, 'id' | 'createdAt'> {}

class AlertEvent extends Model<AlertEventAttributes, AlertEventCreationAttributes> implements AlertEventAttributes {
  public id!: string;
  public ruleId!: string;
  public ruleName!: string;
  public queryResult!: object;
  public triggeredAt!: Date;
  public notified!: boolean;
  public notifiedAt?: Date;
  public readonly createdAt!: Date;
}

AlertEvent.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    ruleId: {
      type: DataTypes.UUID,
      allowNull: false
    },
    ruleName: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    queryResult: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    triggeredAt: {
      type: DataTypes.DATE,
      allowNull: false
    },
    notified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    notifiedAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'alert_events',
    timestamps: true,
    updatedAt: false
  }
);

export default AlertEvent;
