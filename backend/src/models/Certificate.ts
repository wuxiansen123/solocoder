import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface CertificateAttributes {
  id: string;
  certificate_number: string;
  user_id: string;
  course_id?: string;
  training_plan_id?: string;
  exam_id?: string;
  template_id?: string;
  certificate_type: 'completion' | 'achievement' | 'exam';
  title: string;
  issue_date: Date;
  expiry_date?: Date;
  file_url?: string;
  verification_code: string;
  is_verified: boolean;
  issued_by?: string;
  created_at: Date;
}

interface CertificateCreationAttributes extends Optional<CertificateAttributes, 'id' | 'created_at' | 'is_verified' | 'certificate_number' | 'verification_code'> {}

class Certificate extends Model<CertificateAttributes, CertificateCreationAttributes> implements CertificateAttributes {
  public id!: string;
  public certificate_number!: string;
  public user_id!: string;
  public course_id?: string;
  public training_plan_id?: string;
  public exam_id?: string;
  public template_id?: string;
  public certificate_type!: 'completion' | 'achievement' | 'exam';
  public title!: string;
  public issue_date!: Date;
  public expiry_date?: Date;
  public file_url?: string;
  public verification_code!: string;
  public is_verified!: boolean;
  public issued_by?: string;
  public readonly created_at!: Date;
}

Certificate.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    certificate_number: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    training_plan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    exam_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    template_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    certificate_type: {
      type: DataTypes.ENUM('completion', 'achievement', 'exam'),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    issue_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    expiry_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    file_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    verification_code: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
    },
    is_verified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    issued_by: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'certificates',
    timestamps: false,
    indexes: [
      {
        fields: ['user_id', 'certificate_type'],
      },
      {
        fields: ['certificate_number'],
      },
      {
        fields: ['verification_code'],
      },
    ],
  }
);

export default Certificate;
