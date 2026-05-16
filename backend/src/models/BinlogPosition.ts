import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';
import SyncTask from './SyncTask';

export interface IBinlogPositionAttributes {
  id?: string;
  taskId: string;
  binlogFilename: string;
  binlogPosition: number;
  gtidSet?: string;
  updatedAt?: Date;
}

class BinlogPosition extends Model<IBinlogPositionAttributes> implements IBinlogPositionAttributes {
  public id!: string;
  public taskId!: string;
  public binlogFilename!: string;
  public binlogPosition!: number;
  public gtidSet?: string;
  public readonly updatedAt!: Date;
}

BinlogPosition.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    taskId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      field: 'task_id',
      references: {
        model: SyncTask,
        key: 'id',
      },
    },
    binlogFilename: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'binlog_filename',
    },
    binlogPosition: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'binlog_position',
    },
    gtidSet: {
      type: DataTypes.TEXT,
      field: 'gtid_set',
    },
  },
  {
    sequelize,
    modelName: 'BinlogPosition',
    tableName: 'binlog_position',
    timestamps: true,
    createdAt: false,
    underscored: true,
  }
);

BinlogPosition.belongsTo(SyncTask, { as: 'task', foreignKey: 'taskId' });

export default BinlogPosition;
