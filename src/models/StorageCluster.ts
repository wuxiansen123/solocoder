import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface StorageClusterAttributes {
  id: string;
  name: string;
  type: 'elasticsearch' | 'opensearch';
  nodes: string[];
  authType: 'none' | 'basic' | 'api_key';
  encryptedCredential: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface StorageClusterCreationAttributes extends Optional<StorageClusterAttributes, 'id' | 'createdAt' | 'updatedAt' | 'isDefault' | 'authType'> {}

class StorageCluster extends Model<StorageClusterAttributes, StorageClusterCreationAttributes> implements StorageClusterAttributes {
  public id!: string;
  public name!: string;
  public type!: 'elasticsearch' | 'opensearch';
  public nodes!: string[];
  public authType!: 'none' | 'basic' | 'api_key';
  public encryptedCredential!: string;
  public isDefault!: boolean;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

StorageCluster.init(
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
      type: DataTypes.ENUM('elasticsearch', 'opensearch'),
      allowNull: false,
      defaultValue: 'elasticsearch'
    },
    nodes: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: []
    },
    authType: {
      type: DataTypes.ENUM('none', 'basic', 'api_key'),
      allowNull: false,
      defaultValue: 'none'
    },
    encryptedCredential: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    isDefault: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    }
  },
  {
    sequelize,
    tableName: 'storage_clusters',
    timestamps: true
  }
);

export default StorageCluster;
