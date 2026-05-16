import Queue from 'bull';
import { v4 as uuidv4 } from 'uuid';
import { Op } from 'sequelize';
import { Server } from 'socket.io';
import { Enrollment } from '../models';
import config from '../config';

export interface BatchAssignmentJobData {
  taskId: string;
  trainingPlanId: string;
  userIds: string[];
  enrolledBy: string;
  statusChannel: string;
}

export interface BatchAssignmentProgress {
  taskId: string;
  total: number;
  processed: number;
  failed: number;
  completed: boolean;
  error?: string;
}

class BatchAssignmentService {
  private queue: Queue<BatchAssignmentJobData>;
  private progressMap: Map<string, BatchAssignmentProgress>;
  private io: Server | null = null;

  constructor() {
    this.queue = new Queue('batch-assignment', {
      redis: {
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        db: config.redis.db,
      },
      defaultJobOptions: {
        attempts: 2,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: 100,
      },
      limiter: {
        max: 5,
        duration: 1000,
      },
    });

    this.progressMap = new Map();
    this.setupProcessors();
  }

  setIO(io: Server) {
    this.io = io;
  }

  private broadcastProgress(taskId: string, progress: BatchAssignmentProgress) {
    if (this.io) {
      this.io.of('/batch-assignment').to(`task:${taskId}`).emit('progress', progress);
    }
  }

  private setupProcessors() {
    this.queue.process(async (job) => {
      const { taskId, trainingPlanId, userIds, enrolledBy, statusChannel } = job.data;

      this.progressMap.set(taskId, {
        taskId,
        total: userIds.length,
        processed: 0,
        failed: 0,
        completed: false,
      });

      try {
        const batchSize = 100;
        const batches = Math.ceil(userIds.length / batchSize);

        for (let i = 0; i < batches; i++) {
          const batch = userIds.slice(i * batchSize, (i + 1) * batchSize);

          const existingEnrollments = await Enrollment.findAll({
            where: {
              training_plan_id: trainingPlanId,
              user_id: {
                [Op.in]: batch,
              },
            },
            attributes: ['user_id'],
          });

          const existingUserIds = new Set(existingEnrollments.map((e) => e.user_id));
          const newUserIds = batch.filter((id) => !existingUserIds.has(id));

          if (newUserIds.length > 0) {
            try {
              const enrollmentRecords = newUserIds.map((userId) => ({
                id: uuidv4(),
                user_id: userId,
                training_plan_id: trainingPlanId,
                enrollment_type: 'batch' as const,
                enrolled_by: enrolledBy,
                progress_percentage: 0,
                status: 'enrolled' as const,
                enrolled_at: new Date(),
                updated_at: new Date(),
              }));

              await Enrollment.bulkCreate(enrollmentRecords, {
                ignoreDuplicates: true,
              });
            } catch (batchError) {
              console.error(`Batch ${i + 1} 处理错误:`, batchError);
              const progress = this.progressMap.get(taskId);
              if (progress) {
                progress.failed += newUserIds.length;
              }
            }
          }

          const progress = this.progressMap.get(taskId);
          if (progress) {
            progress.processed += batch.length;
            this.progressMap.set(taskId, progress);
            this.broadcastProgress(taskId, progress);
          }

          if (i < batches - 1) {
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
        }

        const finalProgress = this.progressMap.get(taskId);
        if (finalProgress) {
          finalProgress.completed = true;
          this.progressMap.set(taskId, finalProgress);
          this.broadcastProgress(taskId, finalProgress);
        }

        setTimeout(() => {
          this.progressMap.delete(taskId);
        }, 300000);

        return { success: true, taskId };
      } catch (error) {
        const progress = this.progressMap.get(taskId);
        if (progress) {
          progress.completed = true;
          progress.error = error instanceof Error ? error.message : '未知错误';
          this.progressMap.set(taskId, progress);
        }
        throw error;
      }
    });

    this.queue.on('failed', (job, err) => {
      console.error(`Job ${job.id} 失败:`, err.message);
    });

    this.queue.on('completed', (job) => {
      console.log(`Job ${job.id} 完成`);
    });
  }

  async createBatchJob(
    trainingPlanId: string,
    userIds: string[],
    enrolledBy: string,
    statusChannel: string
  ): Promise<{ taskId: string; totalCount: number }> {
    const taskId = uuidv4();

    await this.queue.add({
      taskId,
      trainingPlanId,
      userIds,
      enrolledBy,
      statusChannel,
    });

    return {
      taskId,
      totalCount: userIds.length,
    };
  }

  getProgress(taskId: string): BatchAssignmentProgress | null {
    return this.progressMap.get(taskId) || null;
  }

  async getQueueStats() {
    return {
      waiting: await this.queue.getWaitingCount(),
      active: await this.queue.getActiveCount(),
      completed: await this.queue.getCompletedCount(),
      failed: await this.queue.getFailedCount(),
    };
  }

  async shutdown() {
    await this.queue.close();
  }
}

export const batchAssignmentService = new BatchAssignmentService();
export default batchAssignmentService;
