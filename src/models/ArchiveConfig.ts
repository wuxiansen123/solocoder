import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ArchiveConfigAttributes {
  id: string;
  name: string;
  indexPattern: string;
  archiveBeforeDays: number;
  storageType: 's3' | 'minio' | 'oss';
  storageConfig: {
    endpoint: string;
    bucket: string;
    accessKey: string;
    secretKey: string;
    region?: string;
  };
  compressionFormat: 'gz' | 'zst';
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface ArchiveConfigCreationAttributes extends Optional<ArchiveConfigAttributes, 'id' | 'createdAt' | 'updatedAt' | 'archiveBeforeDays' | 'compressionFormat' | 'enabled'> {}

class ArchiveConfig extends Model<ArchiveConfigAttributes, ArchiveConfigCreationAttributes> implements ArchiveConfigAttributes {
  public id!: string;
  public name!: string;
  public indexPattern!: string;
  public archiveBeforeDays!: number;
  public storageType!: 's3' | 'minio' | 'oss';
  public storageConfig!: {
    endpoint: string;
    bucket: string;
    accessKey: string;
    secretKey: string;
    region?: string;
  };
  public compressionFormat!: 'gz' | 'zst';
  public enabled!: boolean;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ArchiveConfig.init(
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
    indexPattern: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: 'log-*'
    },
    archiveBeforeDays: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 30
    },
    storageType: {
      type: DataTypes.ENUM('s3', 'minio', 'oss'),
      allowNull: false,
      defaultValue: 'minio'
    },
    storageConfig: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {}
    },
    compressionFormat: {
      type: DataTypes.ENUM('gz', 'zst'),
      allowNull: false,
      defaultValue: 'gz'
    },
    enabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  },
  {
    sequelize,
    tableName: 'archive_configs',
    timestamps: true
  }
);

export default ArchiveConfig;
