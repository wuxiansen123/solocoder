import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';

interface FunnelPendingUserAttributes {
  id: string;
  funnelId: string;
  unifiedUserId: string;
  missingStepIndex: number;
  detectedEventTime: Date;
  windowStart: Date;
  windowEnd: Date;
  status: 'pending' | 'converted' | 'dropped';
  recheckCount: number;
  lastRecheckedAt?: Date;
  createdAt?: Date;
}

interface FunnelPendingUserCreationAttributes
  extends Optional<FunnelPendingUserAttributes, 'id' | 'status' | 'recheckCount' | 'createdAt'> {}

class FunnelPendingUser
  extends Model<FunnelPendingUserAttributes, FunnelPendingUserCreationAttributes>
  implements FunnelPendingUserAttributes
{
  public id!: string;
  public funnelId!: string;
  public unifiedUserId!: string;
  public missingStepIndex!: number;
  public detectedEventTime!: Date;
  public windowStart!: Date;
  public windowEnd!: Date;
  public status!: 'pending' | 'converted' | 'dropped';
  public recheckCount!: number;
  public lastRecheckedAt?: Date;
  public readonly createdAt!: Date;
}

FunnelPendingUser.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    funnelId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'funnels',
        key: 'id',
      },
      onDelete: 'CASCADE',
      field: 'funnel_id',
    },
    unifiedUserId: {
      type: DataTypes.STRING(64),
      allowNull: false,
      field: 'unified_user_id',
    },
    missingStepIndex: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'missing_step_index',
    },
    detectedEventTime: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'detected_event_time',
    },
    windowStart: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'window_start',
    },
    windowEnd: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'window_end',
    },
    status: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'pending',
    },
    recheckCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'recheck_count',
    },
    lastRecheckedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_rechecked_at',
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'funnel_pending_users',
    timestamps: false,
    indexes: [
      {
        fields: ['funnel_id', 'status'],
      },
      {
        fields: ['unified_user_id'],
      },
      {
        fields: ['status'],
      },
    ],
  }
);

export default FunnelPendingUser;
