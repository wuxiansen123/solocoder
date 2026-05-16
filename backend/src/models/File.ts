import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';
import { generateId } from '../utils/snowflake';

export class File extends Model {
  public id!: bigint;
  public message_id!: bigint | null;
  public user_id!: bigint;
  public filename!: string;
  public file_size!: bigint;
  public mime_type!: string;
  public storage_path!: string;
  public thumbnail_path!: string | null;
  public md5_hash!: string | null;
  public readonly created_at!: Date;
}

File.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      defaultValue: () => generateId()
    },
    message_id: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    filename: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    file_size: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    mime_type: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    storage_path: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    thumbnail_path: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    md5_hash: {
      type: DataTypes.STRING(32),
      allowNull: true
    }
  },
  {
    sequelize,
    tableName: 'files',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false
  }
);

export default File;