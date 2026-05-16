import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export type TopologyType = 'star' | 'chain' | 'bidirectional';
export type TopologyStatus = 'active' | 'inactive' | 'error';

export interface ITopologyNode {
  taskId: string;
  name?: string;
  upstreamTaskIds?: string[];
  position?: { x: number; y: number };
}

export interface ITopologyEdge {
  id: string;
  from: string;
  to: string;
}

export interface ITopologyConfig {
  nodes: ITopologyNode[];
  edges: ITopologyEdge[];
  conflictResolution?: 'last_write_wins' | 'timestamp_priority' | 'version_priority';
}

export interface ISyncTopologyAttributes {
  id?: string;
  name: string;
  topologyType: TopologyType;
  config: ITopologyConfig;
  status?: TopologyStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

class SyncTopology extends Model<ISyncTopologyAttributes> implements ISyncTopologyAttributes {
  public id!: string;
  public name!: string;
  public topologyType!: TopologyType;
  public config!: ITopologyConfig;
  public status!: TopologyStatus;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

SyncTopology.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    topologyType: {
      type: DataTypes.ENUM('star', 'chain', 'bidirectional'),
      allowNull: false,
      field: 'topology_type',
    },
    config: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive', 'error'),
      allowNull: false,
      defaultValue: 'active',
    },
  },
  {
    sequelize,
    modelName: 'SyncTopology',
    tableName: 'sync_topologies',
    timestamps: true,
    underscored: true,
  }
);

export default SyncTopology;
