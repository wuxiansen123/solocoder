import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AnomalyModelAttributes {
  id: string;
  name: string;
  type: 'moving_avg' | 'std_dev' | 'seasonal';
  service: string;
  metricType: 'log_volume' | 'error_rate' | 'latency';
  params: {
    windowSize: number;
    threshold: number;
    seasonality?: 'daily' | 'weekly' | 'hourly';
  };
  trainStatus: 'idle' | 'training' | 'trained' | 'failed';
  lastTrainedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface AnomalyModelCreationAttributes extends Optional<AnomalyModelAttributes, 'id' | 'createdAt' | 'updatedAt' | 'trainStatus'> {}

class AnomalyModel extends Model<AnomalyModelAttributes, AnomalyModelCreationAttributes> implements AnomalyModelAttributes {
  public id!: string;
  public name!: string;
  public type!: 'moving_avg' | 'std_dev' | 'seasonal';
  public service!: string;
  public metricType!: 'log_volume' | 'error_rate' | 'latency';
  public params!: {
    windowSize: number;
    threshold: number;
    seasonality?: 'daily' | 'weekly' | 'hourly';
  };
  public trainStatus!: 'idle' | 'training' | 'trained' | 'failed';
  public lastTrainedAt?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

AnomalyModel.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    type: {
      type: DataTypes.ENUM('moving_avg', 'std_dev', 'seasonal'),
      allowNull: false,
      defaultValue: 'std_dev'
    },
    service: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    metricType: {
      type: DataTypes.ENUM('log_volume', 'error_rate', 'latency'),
      allowNull: false,
      defaultValue: 'log_volume'
    },
    params: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {
        windowSize: 60,
        threshold: 3
      }
    },
    trainStatus: {
      type: DataTypes.ENUM('idle', 'training', 'trained', 'failed'),
      allowNull: false,
      defaultValue: 'idle'
    },
    lastTrainedAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'anomaly_models',
    timestamps: true
  }
);

export default AnomalyModel;
