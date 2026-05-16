import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface KnowledgeArticleAttributes {
  id: string;
  title: string;
  content: string;
  article_type: 'course' | 'section' | 'discussion' | 'qa' | 'document';
  source_id: string;
  course_id?: string;
  tags?: string[];
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

interface KnowledgeArticleCreationAttributes extends Optional<KnowledgeArticleAttributes, 'id' | 'created_at' | 'updated_at'> {}

class KnowledgeArticle extends Model<KnowledgeArticleAttributes, KnowledgeArticleCreationAttributes> implements KnowledgeArticleAttributes {
  public id!: string;
  public title!: string;
  public content!: string;
  public article_type!: 'course' | 'section' | 'discussion' | 'qa' | 'document';
  public source_id!: string;
  public course_id?: string;
  public tags?: string[];
  public created_by?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

KnowledgeArticle.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    article_type: {
      type: DataTypes.ENUM('course', 'section', 'discussion', 'qa', 'document'),
      allowNull: false,
    },
    source_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'knowledge_articles',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['article_type'] },
      { fields: ['course_id'] },
      { fields: ['tags'], using: 'gin' },
    ],
  }
);

export default KnowledgeArticle;
