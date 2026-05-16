import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface EnrollmentAttributes {
  id: string;
  user_id: string;
  training_plan_id?: string;
  course_id?: string;
  enrollment_type: 'self' | 'assigned' | 'batch';
  enrolled_by?: string;
  progress_percentage: number;
  status: 'enrolled' | 'in_progress' | 'completed' | 'expired' | 'failed';
  completed_at?: Date;
  enrolled_at: Date;
  updated_at: Date;
}

interface EnrollmentCreationAttributes extends Optional<EnrollmentAttributes, 'id' | 'enrolled_at' | 'updated_at' | 'progress_percentage' | 'status'> {}

class Enrollment extends Model<EnrollmentAttributes, EnrollmentCreationAttributes> implements EnrollmentAttributes {
  public id!: string;
  public user_id!: string;
  public training_plan_id?: string;
  public course_id?: string;
  public enrollment_type!: 'self' | 'assigned' | 'batch';
  public enrolled_by?: string;
  public progress_percentage!: number;
  public status!: 'enrolled' | 'in_progress' | 'completed' | 'expired' | 'failed';
  public completed_at?: Date;
  public readonly enrolled_at!: Date;
  public readonly updated_at!: Date;
}

Enrollment.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    training_plan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    course_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    enrollment_type: {
      type: DataTypes.ENUM('self', 'assigned', 'batch'),
      allowNull: false,
    },
    enrolled_by: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    progress_percentage: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM('enrolled', 'in_progress', 'completed', 'expired', 'failed'),
      allowNull: false,
      defaultValue: 'enrolled',
    },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    enrolled_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'enrollments',
    timestamps: true,
    createdAt: 'enrolled_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['user_id', 'training_plan_id'],
        unique: true,
        where: {
          training_plan_id: { [DataTypes.Op.ne]: null },
        },
      },
      {
        fields: ['user_id', 'course_id'],
        unique: true,
        where: {
          course_id: { [DataTypes.Op.ne]: null },
        },
      },
    ],
  }
);

export default Enrollment;
