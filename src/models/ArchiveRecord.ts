import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface ArchiveRecordAttributes {
  id: string;
  configId: string;
  indexName: string;
  archivedAt: Date;
  dataSize: number;
  status: 'running' | 'completed' | 'failed';
  errorMessage?: string;
  objectPath?: string;
  documentCount?: number;
  restored?: boolean;
  restoredAt?: Date;
  restoreExpiresAt?: Date;
}

interface ArchiveRecordCreationAttributes extends Optional<ArchiveRecordAttributes, 'id' | 'archivedAt' | 'status' | 'restored'> {}

class ArchiveRecord extends Model<ArchiveRecordAttributes, ArchiveRecordCreationAttributes> implements ArchiveRecordAttributes {
  public id!: string;
  public configId!: string;
  public indexName!: string;
  public archivedAt!: Date;
  public dataSize!: number;
  public status!: 'running' | 'completed' | 'failed';
  public errorMessage?: string;
  public objectPath?: string;
  public documentCount?: number;
  public restored?: boolean;
  public restoredAt?: Date;
  public restoreExpiresAt?: Date;
}

ArchiveRecord.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    configId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'archive_configs',
        key: 'id'
      }
    },
    indexName: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    archivedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    dataSize: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0
    },
    status: {
      type: DataTypes.ENUM('running', 'completed', 'failed'),
      allowNull: false,
      defaultValue: 'running'
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    objectPath: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    documentCount: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    restored: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    restoredAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    restoreExpiresAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'archive_records',
    timestamps: true,
    indexes: [
      { fields: ['indexName'] },
      { fields: ['status'] },
      { fields: ['archivedAt'] }
    ]
  }
);

export default ArchiveRecord;
