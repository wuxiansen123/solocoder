import SyncTask from '../models/SyncTask';
import TaskEngine from './TaskEngine';
import alertService from './AlertService';
import logger from '../utils/logger';

export class TaskManager {
  private static instance: TaskManager;
  private engines: Map<string, TaskEngine> = new Map();

  private constructor() {}

  static getInstance(): TaskManager {
    if (!TaskManager.instance) {
      TaskManager.instance = new TaskManager();
    }
    return TaskManager.instance;
  }

  async startTask(taskId: string): Promise<void> {
    if (this.engines.has(taskId)) {
      throw new Error('Task is already running');
    }

    const task = await SyncTask.findByPk(taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    const engine = new TaskEngine(task);

    engine.on('started', (progress) => {
      logger.info(`Task ${taskId} started`, progress);
    });

    engine.on('progress', (progress) => {
    });

    engine.on('paused', () => {
      logger.info(`Task ${taskId} paused`);
    });

    engine.on('resumed', () => {
      logger.info(`Task ${taskId} resumed`);
    });

    engine.on('stopped', (progress) => {
      logger.info(`Task ${taskId} stopped`, progress);
      this.engines.delete(taskId);
      alertService.unregisterEngine(taskId);
    });

    engine.on('completed', (progress) => {
      logger.info(`Task ${taskId} completed`, progress);
      this.engines.delete(taskId);
      alertService.unregisterEngine(taskId);
    });

    engine.on('error', (error) => {
      logger.error(`Task ${taskId} error:`, error);
      this.engines.delete(taskId);
      alertService.unregisterEngine(taskId);
    });

    this.engines.set(taskId, engine);
    alertService.registerEngine(taskId, engine);

    await engine.start();
  }

  async pauseTask(taskId: string): Promise<void> {
    const engine = this.engines.get(taskId);
    if (!engine) {
      throw new Error('Task is not running');
    }
    await engine.pause();
  }

  async resumeTask(taskId: string): Promise<void> {
    const engine = this.engines.get(taskId);
    if (!engine) {
      throw new Error('Task is not running');
    }
    await engine.resume();
  }

  async stopTask(taskId: string): Promise<void> {
    const engine = this.engines.get(taskId);
    if (!engine) {
      throw new Error('Task is not running');
    }
    await engine.stop();
  }

  getTaskProgress(taskId: string) {
    const engine = this.engines.get(taskId);
    if (!engine) {
      return null;
    }
    return engine.getProgress();
  }

  getTaskStatus(taskId: string): string | null {
    const engine = this.engines.get(taskId);
    if (!engine) {
      return null;
    }
    return engine.getStatus();
  }

  getAllRunningTasks(): string[] {
    return Array.from(this.engines.keys());
  }

  async getAllTasks(): Promise<SyncTask[]> {
    return await SyncTask.findAll();
  }

  shutdown(): void {
    logger.info('Shutting down all running tasks...');
    for (const [taskId, engine] of this.engines) {
      engine.stop().catch((error) => {
        logger.error(`Error stopping task ${taskId}:`, error);
      });
    }
    this.engines.clear();
    logger.info('All tasks shutdown complete');
  }
}

export default TaskManager.getInstance();
