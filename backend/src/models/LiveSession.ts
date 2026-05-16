import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface LiveSessionAttributes {
  id: string;
  course_id: string;
  section_id?: string;
  title: string;
  description?: string;
  live_type: 'webrtc' | 'tencent' | 'dingtalk';
  stream_key?: string;
  push_url?: string;
  play_url?: string;
  hls_url?: string;
  start_time: Date;
  end_time: Date;
  actual_start_time?: Date;
  actual_end_time?: Date;
  status: 'scheduled' | 'living' | 'ended' | 'cancelled';
  max_viewers: number;
  current_viewers: number;
  total_viewers: number;
  total_chat_messages: number;
  total_likes: number;
  is_recorded: boolean;
  record_url?: string;
  playback_section_id?: string;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

interface LiveSessionCreationAttributes extends Optional<LiveSessionAttributes, 'id' | 'created_at' | 'updated_at' | 'max_viewers' | 'current_viewers' | 'total_viewers' | 'total_chat_messages' | 'total_likes' | 'is_recorded' | 'status'> {}

class LiveSession extends Model<LiveSessionAttributes, LiveSessionCreationAttributes> implements LiveSessionAttributes {
  public id!: string;
  public course_id!: string;
  public section_id?: string;
  public title!: string;
  public description?: string;
  public live_type!: 'webrtc' | 'tencent' | 'dingtalk';
  public stream_key?: string;
  public push_url?: string;
  public play_url?: string;
  public hls_url?: string;
  public start_time!: Date;
  public end_time!: Date;
  public actual_start_time?: Date;
  public actual_end_time?: Date;
  public status!: 'scheduled' | 'living' | 'ended' | 'cancelled';
  public max_viewers!: number;
  public current_viewers!: number;
  public total_viewers!: number;
  public total_chat_messages!: number;
  public total_likes!: number;
  public is_recorded!: boolean;
  public record_url?: string;
  public playback_section_id?: string;
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

LiveSession.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    section_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    live_type: {
      type: DataTypes.ENUM('webrtc', 'tencent', 'dingtalk'),
      allowNull: false,
    },
    stream_key: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    push_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    play_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    hls_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    start_time: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    end_time: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    actual_start_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    actual_end_time: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('scheduled', 'living', 'ended', 'cancelled'),
      allowNull: false,
      defaultValue: 'scheduled',
    },
    max_viewers: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 500,
    },
    current_viewers: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    total_viewers: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    total_chat_messages: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    total_likes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    is_recorded: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    record_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    playback_section_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'live_sessions',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['course_id'] },
      { fields: ['status'] },
      { fields: ['start_time'] },
    ],
  }
);

export default LiveSession;
