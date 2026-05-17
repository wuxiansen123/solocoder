import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AnomalyEventAttributes {
  id: string;
  metric_id?: string;
  metric_name: string;
  current_value: number;
  expected_value?: number;
  deviation_percentage?: number;
  anomaly_type: string;
  severity: string;
  detected_at: Date;
  status: string;
  resolved_by?: string;
  resolved_at?: Date;
  note?: string;
  created_at: Date;
}

interface AnomalyEventCreationAttributes extends Optional<AnomalyEventAttributes, 'id' | 'anomaly_type' | 'severity' | 'detected_at' | 'status' | 'created_at'> {}

class AnomalyEvent extends Model<AnomalyEventAttributes, AnomalyEventCreationAttributes> implements AnomalyEventAttributes {
  public id!: string;
  public metric_id?: string;
  public metric_name!: string;
  public current_value!: number;
  public expected_value?: number;
  public deviation_percentage?: number;
  public anomaly_type!: string;
  public severity!: string;
  public detected_at!: Date;
  public status!: string;
  public resolved_by?: string;
  public resolved_at?: Date;
  public note?: string;
  public readonly created_at!: Date;
}

AnomalyEvent.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    metric_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    metric_name: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    current_value: {
      type: DataTypes.DOUBLE,
      allowNull: false,
    },
    expected_value: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    deviation_percentage: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    anomaly_type: {
      type: DataTypes.STRING(16),
      defaultValue: 'spike',
    },
    severity: {
      type: DataTypes.STRING(16),
      defaultValue: 'warning',
    },
    detected_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    status: {
      type: DataTypes.STRING(32),
      defaultValue: 'unacknowledged',
    },
    resolved_by: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    resolved_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'anomaly_events',
    timestamps: false,
    underscored: true,
  }
);

export default AnomalyEvent;
