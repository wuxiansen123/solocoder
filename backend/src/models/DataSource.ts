import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import { encryptPasswordsInConfig, decryptPasswordsInConfig } from '../utils/encryption';

export type DataSourceType = 'mysql' | 'postgresql' | 'mongodb' | 'elasticsearch' | 'kafka' | 'rabbitmq' | 'http_api';
export type DataSourceStatus = 'connected' | 'disconnected' | 'error';

export interface IDataSourceAttributes {
  id?: string;
  name: string;
  type: DataSourceType;
  connectionConfig: Record<string, any>;
  poolParams?: Record<string, any>;
  status?: DataSourceStatus;
  lastCheckTime?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

class DataSource extends Model<IDataSourceAttributes> implements IDataSourceAttributes {
  public id!: string;
  public name!: string;
  public type!: DataSourceType;
  public connectionConfig!: Record<string, any>;
  public poolParams?: Record<string, any>;
  public status!: DataSourceStatus;
  public lastCheckTime?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;

  public getDecryptedConfig(): Record<string, any> {
    return decryptPasswordsInConfig(this.connectionConfig);
  }
}

DataSource.init(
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
    type: {
      type: DataTypes.ENUM('mysql', 'postgresql', 'mongodb', 'elasticsearch', 'kafka', 'rabbitmq', 'http_api'),
      allowNull: false,
    },
    connectionConfig: {
      type: DataTypes.JSONB,
      allowNull: false,
      field: 'connection_config',
    },
    poolParams: {
      type: DataTypes.JSONB,
      field: 'pool_params',
    },
    status: {
      type: DataTypes.ENUM('connected', 'disconnected', 'error'),
      allowNull: false,
      defaultValue: 'disconnected',
    },
    lastCheckTime: {
      type: DataTypes.DATE,
      field: 'last_check_time',
    },
  },
  {
    sequelize,
    modelName: 'DataSource',
    tableName: 'data_sources',
    timestamps: true,
    underscored: true,
    hooks: {
      beforeCreate: (dataSource: DataSource) => {
        dataSource.connectionConfig = encryptPasswordsInConfig(dataSource.connectionConfig);
      },
      beforeUpdate: (dataSource: DataSource) => {
        dataSource.connectionConfig = encryptPasswordsInConfig(dataSource.connectionConfig);
      },
    },
  }
);

export default DataSource;
