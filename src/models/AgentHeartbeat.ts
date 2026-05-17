import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AgentHeartbeatAttributes {
  id: string;
  agentId: string;
  hostname: string;
  status: 'running' | 'paused' | 'error';
  ipAddress?: string;
  memoryUsage?: number;
  cpuUsage?: number;
  tasksCount?: number;
  lastHeartbeat: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface AgentHeartbeatCreationAttributes extends Optional<AgentHeartbeatAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class AgentHeartbeat extends Model<AgentHeartbeatAttributes, AgentHeartbeatCreationAttributes> implements AgentHeartbeatAttributes {
  public id!: string;
  public agentId!: string;
  public hostname!: string;
  public status!: 'running' | 'paused' | 'error';
  public ipAddress?: string;
  public memoryUsage?: number;
  public cpuUsage?: number;
  public tasksCount?: number;
  public lastHeartbeat!: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

AgentHeartbeat.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    agentId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true
    },
    hostname: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('running', 'paused', 'error'),
      allowNull: false
    },
    ipAddress: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    memoryUsage: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    cpuUsage: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    tasksCount: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    lastHeartbeat: {
      type: DataTypes.DATE,
      allowNull: false
    }
  },
  {
    sequelize,
    tableName: 'agent_heartbeats',
    timestamps: true
  }
);

export default AgentHeartbeat;
