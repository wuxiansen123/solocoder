import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface QuestionBankAttributes {
  id: string;
  name: string;
  description?: string;
  category_id?: string;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

interface QuestionBankCreationAttributes extends Optional<QuestionBankAttributes, 'id' | 'created_at' | 'updated_at'> {}

class QuestionBank extends Model<QuestionBankAttributes, QuestionBankCreationAttributes> implements QuestionBankAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public category_id?: string;
  public created_by!: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
  public readonly deleted_at?: Date;
}

QuestionBank.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    category_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    deleted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'question_banks',
    timestamps: true,
    paranoid: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    deletedAt: 'deleted_at',
  }
);

export default QuestionBank;
