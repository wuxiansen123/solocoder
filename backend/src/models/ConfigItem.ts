import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import App from './App';
import Environment from './Environment';
import ConfigGroup from './ConfigGroup';
import User from './User';
import { encrypt, decrypt, maskSensitiveValue } from '../utils/encryption';

class ConfigItem extends Model {
  public id!: string;
  public app_id!: string;
  public env_id!: string;
  public group_id!: string | null;
  public key!: string;
  public value!: string | null;
  public value_type!: 'string' | 'int' | 'float' | 'bool' | 'json' | 'yaml' | 'properties';
  public description!: string | null;
  public validation_rules!: any;
  public is_sensitive!: boolean;
  public tags!: any;
  public version!: number;
  public created_by_id!: string | null;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  public getDecryptedValue(): string | null {
    if (!this.value) return null;
    if (this.is_sensitive) {
      return decrypt(this.value);
    }
    return this.value;
  }

  public getMaskedValue(): string | null {
    if (this.is_sensitive) {
      return maskSensitiveValue();
    }
    return this.value;
  }
}

ConfigItem.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    app_id: {
      type: DataTypes.UUID,
      references: {
        model: 'apps',
        key: 'id',
      },
      allowNull: false,
    },
    env_id: {
      type: DataTypes.UUID,
      references: {
        model: 'environments',
        key: 'id',
      },
      allowNull: false,
    },
    group_id: {
      type: DataTypes.UUID,
      references: {
        model: 'config_groups',
        key: 'id',
      },
      allowNull: true,
    },
    key: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    value: {
      type: DataTypes.TEXT,
      allowNull: true,
      set(value: string | null) {
        if (value !== null && this.getDataValue('is_sensitive')) {
          this.setDataValue('value', encrypt(value));
        } else {
          this.setDataValue('value', value);
        }
      },
    },
    value_type: {
      type: DataTypes.ENUM('string', 'int', 'float', 'bool', 'json', 'yaml', 'properties'),
      defaultValue: 'string',
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    validation_rules: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    is_sensitive: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    tags: {
      type: DataTypes.JSONB,
      defaultValue: [],
    },
    version: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
    },
    created_by_id: {
      type: DataTypes.UUID,
      references: {
        model: 'users',
        key: 'id',
      },
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'config_items',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        unique: true,
        fields: ['app_id', 'env_id', 'key'],
      },
    ],
    hooks: {
      beforeUpdate: async (item: ConfigItem) => {
        if (item.changed('value') && item.is_sensitive && item.value) {
          item.setDataValue('value', encrypt(item.value));
        }
        if (item.changed()) {
          item.version = (item.version || 1) + 1;
        }
      },
    },
  }
);

ConfigItem.belongsTo(App, { foreignKey: 'app_id' });
ConfigItem.belongsTo(Environment, { foreignKey: 'env_id' });
ConfigItem.belongsTo(ConfigGroup, { foreignKey: 'group_id' });
ConfigItem.belongsTo(User, { foreignKey: 'created_by_id', as: 'created_by' });
App.hasMany(ConfigItem, { foreignKey: 'app_id' });
Environment.hasMany(ConfigItem, { foreignKey: 'env_id' });
ConfigGroup.hasMany(ConfigItem, { foreignKey: 'group_id' });

export default ConfigItem;
