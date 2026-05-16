import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface AssignmentSubmissionAttributes {
  id: string;
  assignment_id: string;
  user_id: string;
  content?: string;
  attachment_urls?: string[];
  submission_time: Date;
  is_late: boolean;
  score?: number;
  feedback?: string;
  graded_by?: string;
  graded_at?: Date;
  plagiarism_similarity_score?: number;
  plagiarism_detected: boolean;
  plagiarism_details?: any;
  simhash_fingerprint?: string;
  resubmit_count: number;
  status: 'submitted' | 'graded' | 'returned' | 'resubmitted';
  created_at: Date;
  updated_at: Date;
}

interface AssignmentSubmissionCreationAttributes extends Optional<AssignmentSubmissionAttributes, 'id' | 'created_at' | 'updated_at' | 'submission_time' | 'is_late' | 'plagiarism_detected' | 'resubmit_count' | 'status'> {}

class AssignmentSubmission extends Model<AssignmentSubmissionAttributes, AssignmentSubmissionCreationAttributes> implements AssignmentSubmissionAttributes {
  public id!: string;
  public assignment_id!: string;
  public user_id!: string;
  public content?: string;
  public attachment_urls?: string[];
  public submission_time!: Date;
  public is_late!: boolean;
  public score?: number;
  public feedback?: string;
  public graded_by?: string;
  public graded_at?: Date;
  public plagiarism_similarity_score?: number;
  public plagiarism_detected!: boolean;
  public plagiarism_details?: any;
  public simhash_fingerprint?: string;
  public resubmit_count!: number;
  public status!: 'submitted' | 'graded' | 'returned' | 'resubmitted';
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

AssignmentSubmission.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    assignment_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    attachment_urls: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    submission_time: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    is_late: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    score: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    feedback: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    graded_by: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    graded_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    plagiarism_similarity_score: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    plagiarism_detected: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    plagiarism_details: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    simhash_fingerprint: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    resubmit_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM('submitted', 'graded', 'returned', 'resubmitted'),
      allowNull: false,
      defaultValue: 'submitted',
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
    tableName: 'assignment_submissions',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['assignment_id'] },
      { fields: ['user_id'] },
      { fields: ['status'] },
      { fields: ['plagiarism_detected'] },
      { fields: ['simhash_fingerprint'] },
    ],
  }
);

export default AssignmentSubmission;
