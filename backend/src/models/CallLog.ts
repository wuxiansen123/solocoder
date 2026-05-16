import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CallLogAttributes {
  id: string;
  type: 'audio' | 'video' | 'conference';
  caller_id: string;
  participant_ids: string[];
  start_time?: Date;
  end_time?: Date;
  duration?: number;
  status: 'calling' | 'ringing' | 'connected' | 'missed' | 'ended' | 'rejected';
  recording_url?: string;
  quality_stats?: any;
  created_at?: Date;
  updated_at?: Date;
}

interface CallLogCreationAttributes extends Optional<CallLogAttributes, 'id' | 'created_at' | 'updated_at'> {}

class CallLog extends Model<CallLogAttributes, CallLogCreationAttributes> implements CallLogAttributes {
  public id!: string;
  public type!: 'audio' | 'video' | 'conference';
  public caller_id!: string;
  public participant_ids!: string[];
  public start_time?: Date;
  public end_time?: Date;
  public duration?: number;
  public status!: 'calling' | 'ringing' | 'connected' | 'missed' | 'ended' | 'rejected';
  public recording_url?: string;
  public quality_stats?: any;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

CallLog.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true
    },
    type: {
      type: DataTypes.ENUM('audio', 'video', 'conference'),
      allowNull: false
    },
    caller_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    participant_ids: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: []
    },
    start_time: {
      type: DataTypes.DATE
    },
    end_time: {
      type: DataTypes.DATE
    },
    duration: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    status: {
      type: DataTypes.ENUM('calling', 'ringing', 'connected', 'missed', 'ended', 'rejected'),
      allowNull: false,
      defaultValue: 'calling'
    },
    recording_url: {
      type: DataTypes.STRING(255)
    },
    quality_stats: {
      type: DataTypes.JSONB
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'call_logs',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['caller_id'] },
      { fields: ['status'] },
      { fields: ['created_at'] }
    ]
  }
);

export default CallLog;