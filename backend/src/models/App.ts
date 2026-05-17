import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

export interface JWTConfig {
  algorithm: 'RS256' | 'HS256';
  publicKey?: string;
  issuer?: string;
  ttlSeconds: number;
}

export interface OAuth2Config {
  provider: string;
  clientId: string;
  clientSecret: string;
  tokenUrl: string;
}

export interface AppAttributes {
  id: string;
  appName: string;
  apiKey: string;
  secretKey: string;
  authType: 'jwt' | 'oauth2' | 'apikey';
  jwtConfig: JWTConfig;
  oauth2Config: OAuth2Config;
  allowedIps: string[];
  allowedReferers: string[];
  status: 'active' | 'inactive';
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AppCreationAttributes extends Optional<AppAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

class App extends Model<AppAttributes, AppCreationAttributes> implements AppAttributes {
  public id!: string;
  public appName!: string;
  public apiKey!: string;
  public secretKey!: string;
  public authType!: 'jwt' | 'oauth2' | 'apikey';
  public jwtConfig!: JWTConfig;
  public oauth2Config!: OAuth2Config;
  public allowedIps!: string[];
  public allowedReferers!: string[];
  public status!: 'active' | 'inactive';
  public createdBy!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

App.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  appName: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  apiKey: {
    type: DataTypes.STRING(64),
    allowNull: false,
    unique: true
  },
  secretKey: {
    type: DataTypes.STRING(512),
    allowNull: false
  },
  authType: {
    type: DataTypes.ENUM('jwt', 'oauth2', 'apikey'),
    defaultValue: 'apikey',
    allowNull: false
  },
  jwtConfig: {
    type: DataTypes.JSONB,
    defaultValue: {
      algorithm: 'HS256',
      ttlSeconds: 3600
    },
    allowNull: false
  },
  oauth2Config: {
    type: DataTypes.JSONB,
    defaultValue: {},
    allowNull: false
  },
  allowedIps: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    defaultValue: [],
    allowNull: false
  },
  allowedReferers: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    defaultValue: [],
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive'),
    defaultValue: 'active',
    allowNull: false
  },
  createdBy: {
    type: DataTypes.STRING(255),
    allowNull: false
  }
}, {
  sequelize,
  tableName: 'apps',
  timestamps: true,
  indexes: [
    { fields: ['apiKey'], unique: true },
    { fields: ['status'] },
    { fields: ['authType'] }
  ]
});

export default App;
