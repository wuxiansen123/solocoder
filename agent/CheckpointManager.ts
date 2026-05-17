import fs from 'fs';
import path from 'path';
import { Checkpoint, InodeCheckpoint } from './types';

export class CheckpointManager {
  private checkpointDir: string;
  private checkpoints: Map<string, Checkpoint> = new Map();
  private inodeCheckpoints: Map<string, Map<number, InodeCheckpoint>> = new Map();
  private dirtyCheckpoints: Set<string> = new Set();
  private dirtyInodeCheckpoints: Set<string> = new Set();
  private flushInterval: NodeJS.Timeout | null = null;
  private recordCount: Map<string, number> = new Map();

  constructor(checkpointDir: string) {
    this.checkpointDir = checkpointDir;
    this.ensureCheckpointDir();
    this.loadAllCheckpoints();
    this.startAutoFlush();
  }

  private ensureCheckpointDir() {
    if (!fs.existsSync(this.checkpointDir)) {
      fs.mkdirSync(this.checkpointDir, { recursive: true });
    }
  }

  private getCheckpointPath(taskId: string): string {
    return path.join(this.checkpointDir, `${taskId}.json`);
  }

  private getInodeCheckpointPath(taskId: string): string {
    return path.join(this.checkpointDir, `${taskId}-inodes.json`);
  }

  private loadAllCheckpoints() {
    try {
      const files = fs.readdirSync(this.checkpointDir);
      for (const file of files) {
        if (file.endsWith('.json') && !file.endsWith('-inodes.json')) {
          const taskId = file.replace('.json', '');
          const filePath = this.getCheckpointPath(taskId);
          try {
            const data = fs.readFileSync(filePath, 'utf8');
            const checkpoint = JSON.parse(data) as Checkpoint;
            this.checkpoints.set(taskId, checkpoint);
          } catch (error) {
            console.error(`Error loading checkpoint for task ${taskId}:`, error);
          }
        }
        if (file.endsWith('-inodes.json')) {
          const taskId = file.replace('-inodes.json', '');
          const filePath = this.getInodeCheckpointPath(taskId);
          try {
            const data = fs.readFileSync(filePath, 'utf8');
            const inodeData = JSON.parse(data) as { inode: number; checkpoint: InodeCheckpoint }[];
            const inodeMap = new Map<number, InodeCheckpoint>();
            inodeData.forEach(item => inodeMap.set(item.inode, item.checkpoint));
            this.inodeCheckpoints.set(taskId, inodeMap);
          } catch (error) {
            console.error(`Error loading inode checkpoints for task ${taskId}:`, error);
          }
        }
      }
    } catch (error) {
      console.error('Error loading checkpoints:', error);
    }
  }

  public getCheckpoint(taskId: string): Checkpoint | null {
    return this.checkpoints.get(taskId) || null;
  }

  public getCheckpointByInode(taskId: string, inode: number): InodeCheckpoint | null {
    const inodeMap = this.inodeCheckpoints.get(taskId);
    if (inodeMap) {
      return inodeMap.get(inode) || null;
    }
    return null;
  }

  public findCheckpointForInode(taskId: string, inode: number): number {
    const inodeCheckpoint = this.getCheckpointByInode(taskId, inode);
    if (inodeCheckpoint) {
      return inodeCheckpoint.position;
    }
    const legacyCheckpoint = this.getCheckpoint(taskId);
    if (legacyCheckpoint && legacyCheckpoint.inode === inode) {
      return legacyCheckpoint.position;
    }
    return 0;
  }

  public updateCheckpoint(taskId: string, checkpoint: Partial<Checkpoint>) {
    const existing = this.checkpoints.get(taskId);
    const newCheckpoint: Checkpoint = {
      taskId,
      filePath: checkpoint.filePath || existing?.filePath || '',
      inode: checkpoint.inode || existing?.inode || 0,
      position: checkpoint.position || existing?.position || 0,
      lastModified: checkpoint.lastModified || existing?.lastModified || Date.now(),
      updatedAt: Date.now()
    };
    this.checkpoints.set(taskId, newCheckpoint);
    this.dirtyCheckpoints.add(taskId);

    const count = (this.recordCount.get(taskId) || 0) + 1;
    this.recordCount.set(taskId, count);

    if (count >= 100) {
      this.flushCheckpoint(taskId);
      this.recordCount.set(taskId, 0);
    }
  }

  public updateInodeCheckpoint(taskId: string, inode: number, position: number, paths: string[]) {
    if (!this.inodeCheckpoints.has(taskId)) {
      this.inodeCheckpoints.set(taskId, new Map());
    }

    const inodeMap = this.inodeCheckpoints.get(taskId)!;
    inodeMap.set(inode, {
      inode,
      position,
      paths,
      lastModified: Date.now(),
      updatedAt: Date.now()
    });

    this.dirtyInodeCheckpoints.add(taskId);
  }

  private flushCheckpoint(taskId: string) {
    const checkpoint = this.checkpoints.get(taskId);
    if (!checkpoint) return;

    const filePath = this.getCheckpointPath(taskId);
    try {
      fs.writeFileSync(filePath, JSON.stringify(checkpoint, null, 2));
      this.dirtyCheckpoints.delete(taskId);
    } catch (error) {
      console.error(`Error flushing checkpoint for task ${taskId}:`, error);
    }
  }

  private flushInodeCheckpoint(taskId: string) {
    const inodeMap = this.inodeCheckpoints.get(taskId);
    if (!inodeMap) return;

    const inodeData = Array.from(inodeMap.entries()).map(([inode, checkpoint]) => ({
      inode,
      checkpoint
    }));

    const filePath = this.getInodeCheckpointPath(taskId);
    try {
      fs.writeFileSync(filePath, JSON.stringify(inodeData, null, 2));
    } catch (error) {
      console.error(`Error flushing inode checkpoints for task ${taskId}:`, error);
    }
  }

  private startAutoFlush() {
    this.flushInterval = setInterval(() => {
      for (const taskId of this.dirtyCheckpoints) {
        this.flushCheckpoint(taskId);
      }
      for (const taskId of this.dirtyInodeCheckpoints) {
        this.flushInodeCheckpoint(taskId);
      }
      this.dirtyInodeCheckpoints.clear();
    }, 5000);
  }

  public stop() {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
    }
    for (const taskId of this.dirtyCheckpoints) {
      this.flushCheckpoint(taskId);
    }
    for (const taskId of this.inodeCheckpoints.keys()) {
      this.flushInodeCheckpoint(taskId);
    }
  }
}
