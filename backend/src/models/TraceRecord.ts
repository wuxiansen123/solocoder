import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface TraceRecordAttributes {
  id: string;
  traceId: string;
  rootSpanName: string;
  startTime: Date;
  endTime?: Date;
  durationMs?: number;
  statusCode?: number;
  routeId?: string;
  clientIp?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TraceRecordCreationAttributes extends Optional<TraceRecordAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class TraceRecord extends Model<TraceRecordAttributes, TraceRecordCreationAttributes> implements TraceRecordAttributes {
  public id!: string;
  public traceId!: string;
  public rootSpanName!: string;
  public startTime!: Date;
  public endTime?: Date;
  public durationMs?: number;
  public statusCode?: number;
  public routeId?: string;
  public clientIp?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

TraceRecord.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  traceId: {
    type: DataTypes.STRING(64),
    allowNull: false
  },
  rootSpanName: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  startTime: {
    type: DataTypes.DATE,
    allowNull: false
  },
  endTime: {
    type: DataTypes.DATE,
    allowNull: true
  },
  durationMs: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  statusCode: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  routeId: {
    type: DataTypes.UUID,
    allowNull: true
  },
  clientIp: {
    type: DataTypes.STRING(64),
    allowNull: true
  }
}, {
  sequelize,
  tableName: 'trace_records',
  timestamps: true,
  indexes: [
    { fields: ['traceId'] },
    { fields: ['routeId'] },
    { fields: ['startTime'] }
  ]
});

export default TraceRecord;
