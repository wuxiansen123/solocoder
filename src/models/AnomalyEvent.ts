import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AnomalyEventAttributes {
  id: string;
  modelId: string;
  service: string;
  metricName: string;
  baseline: number;
  actual: number;
  deviation: number;
  anomalyType: 'spike' | 'drop';
  severity: 'info' | 'warning' | 'critical';
  detectedAt: Date;
  startTime: Date;
  endTime?: Date;
  status: 'open' | 'acknowledged' | 'resolved';
  processed: boolean;
}

interface AnomalyEventCreationAttributes extends Optional<AnomalyEventAttributes, 'id' | 'detectedAt' | 'status' | 'processed'> {}

class AnomalyEvent extends Model<AnomalyEventAttributes, AnomalyEventCreationAttributes> implements AnomalyEventAttributes {
  public id!: string;
  public modelId!: string;
  public service!: string;
  public metricName!: string;
  public baseline!: number;
  public actual!: number;
  public deviation!: number;
  public anomalyType!: 'spike' | 'drop';
  public severity!: 'info' | 'warning' | 'critical';
  public detectedAt!: Date;
  public startTime!: Date;
  public endTime?: Date;
  public status!: 'open' | 'acknowledged' | 'resolved';
  public processed!: boolean;
}

AnomalyEvent.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    modelId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'anomaly_models',
        key: 'id'
      }
    },
    service: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    metricName: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    baseline: {
      type: DataTypes.FLOAT,
      allowNull: false
    },
    actual: {
      type: DataTypes.FLOAT,
      allowNull: false
    },
    deviation: {
      type: DataTypes.FLOAT,
      allowNull: false
    },
    anomalyType: {
      type: DataTypes.ENUM('spike', 'drop'),
      allowNull: false
    },
    severity: {
      type: DataTypes.ENUM('info', 'warning', 'critical'),
      allowNull: false,
      defaultValue: 'warning'
    },
    detectedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    startTime: {
      type: DataTypes.DATE,
      allowNull: false
    },
    endTime: {
      type: DataTypes.DATE,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('open', 'acknowledged', 'resolved'),
      allowNull: false,
      defaultValue: 'open'
    },
    processed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    }
  },
  {
    sequelize,
    tableName: 'anomaly_events',
    timestamps: true,
    indexes: [
      { fields: ['service'] },
      { fields: ['detectedAt'] },
      { fields: ['status'] }
    ]
  }
);

export default AnomalyEvent;
