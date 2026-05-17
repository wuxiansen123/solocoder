import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface FieldMapping {
  sourceField: string;
  targetField: string;
  type: string;
}

interface ParseRuleAttributes {
  id: string;
  name: string;
  type: 'grok' | 'regex' | 'json';
  pattern: string;
  grokTemplateName?: string;
  fieldMappings: FieldMapping[];
  sample?: string;
  ruleType: 'builtin' | 'custom';
  createdAt: Date;
  updatedAt: Date;
}

interface ParseRuleCreationAttributes extends Optional<ParseRuleAttributes, 'id' | 'createdAt' | 'updatedAt' | 'ruleType'> {}

class ParseRule extends Model<ParseRuleAttributes, ParseRuleCreationAttributes> implements ParseRuleAttributes {
  public id!: string;
  public name!: string;
  public type!: 'grok' | 'regex' | 'json';
  public pattern!: string;
  public grokTemplateName?: string;
  public fieldMappings!: FieldMapping[];
  public sample?: string;
  public ruleType!: 'builtin' | 'custom';
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ParseRule.init(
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
      type: DataTypes.ENUM('grok', 'regex', 'json'),
      allowNull: false
    },
    pattern: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    grokTemplateName: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    fieldMappings: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: []
    },
    sample: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    ruleType: {
      type: DataTypes.ENUM('builtin', 'custom'),
      allowNull: false,
      defaultValue: 'custom'
    }
  },
  {
    sequelize,
    tableName: 'parse_rules',
    timestamps: true
  }
);

export default ParseRule;
