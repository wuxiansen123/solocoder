import chokidar from 'chokidar';
import fs from 'fs';
import readline from 'readline';
import path from 'path';
import { EventEmitter } from 'events';
import { CheckpointManager } from './CheckpointManager';
import { InodeManager } from './InodeManager';
import { LogMessage, CollectTask } from './types';

export class FileCollector extends EventEmitter {
  private task: CollectTask;
  private checkpointManager: CheckpointManager;
  private inodeManager: InodeManager;
  private watcher: chokidar.FSWatcher | null = null;
  private hostname: string;
  private lineCount: number = 0;

  constructor(task: CollectTask, checkpointManager: CheckpointManager) {
    super();
    this.task = task;
    this.checkpointManager = checkpointManager;
    this.inodeManager = InodeManager.getInstance();
    this.hostname = require('os').hostname();
  }

  public async start() {
    console.log(`Starting file collector for task: ${this.task.name}, pattern: ${this.task.pathPattern}`);

    this.watcher = chokidar.watch(this.task.pathPattern, {
      persistent: true,
      ignoreInitial: false,
      followSymlinks: true,
      usePolling: true,
      interval: 100,
      binaryInterval: 300
    });

    this.watcher.on('add', (filePath) => this.handleFileAdd(filePath));
    this.watcher.on('change', (filePath) => this.handleFileChange(filePath));
    this.watcher.on('unlink', (filePath) => this.handleFileUnlink(filePath));

    this.watcher.on('ready', () => {
      console.log(`File watcher ready for task: ${this.task.name}`);
    });

    this.watcher.on('error', (error) => {
      console.error(`File watcher error for task ${this.task.name}:`, error);
    });
  }

  private async handleFileAdd(filePath: string) {
    const stats = await fs.promises.stat(filePath);
    console.log(`File added: ${filePath} (inode: ${stats.ino}, nlink: ${stats.nlink})`);

    const initialPosition = this.checkpointManager.findCheckpointForInode(this.task.id, stats.ino);
    const { inode, isNew } = await this.inodeManager.registerPath(filePath, initialPosition);

    if (isNew) {
      await this.readInodeFile(inode, filePath);
    } else {
      console.log(`Skipping duplicate read for inode ${inode} (file: ${filePath}) - already being read via another path`);
    }
  }

  private async handleFileChange(filePath: string) {
    const stats = await fs.promises.stat(filePath);
    const inode = this.inodeManager.getInodeForPath(filePath);

    if (!inode) {
      await this.handleFileAdd(filePath);
      return;
    }

    const stream = this.inodeManager.getStream(inode);
    if (!stream) {
      await this.handleFileAdd(filePath);
      return;
    }

    if (stream.inode !== stats.ino) {
      console.log(`File rotation detected for ${filePath}: inode changed from ${stream.inode} to ${stats.ino}`);
      this.inodeManager.unregisterPath(filePath, inode);
      await this.handleFileAdd(filePath);
      return;
    }

    if (!stream.isReading) {
      await this.readInodeFile(inode, filePath);
    }
  }

  private handleFileUnlink(filePath: string) {
    console.log(`File removed: ${filePath}`);
    const inode = this.inodeManager.getInodeForPath(filePath);
    if (inode) {
      this.inodeManager.unregisterPath(filePath, inode);
    }
  }

  private async readInodeFile(inode: number, primaryPath: string) {
    const stream = this.inodeManager.getStream(inode);
    if (!stream || stream.isReading) {
      return;
    }

    stream.isReading = true;

    try {
      const stats = await fs.promises.stat(primaryPath);
      if (stats.size <= stream.position) {
        stream.isReading = false;
        return;
      }

      console.log(`Reading inode ${inode} from position ${stream.position} (paths: ${Array.from(stream.paths).join(', ')})`);

      const fileStream = fs.createReadStream(primaryPath, {
        start: stream.position,
        encoding: 'utf8'
      });

      const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
      });

      let currentPosition = stream.position;

      for await (const line of rl) {
        const lineLength = Buffer.byteLength(line, 'utf8') + 1;
        currentPosition += lineLength;
        this.lineCount++;

        for (const filePath of stream.paths) {
          const logMessage: LogMessage = {
            hostname: this.hostname,
            filePath,
            taskId: this.task.id,
            timestamp: Date.now(),
            message: line,
            rawMessage: line
          };

          this.emit('log', logMessage, this.task.kafkaTopic);
        }

        stream.position = currentPosition;

        if (this.lineCount % 100 === 0) {
          this.checkpointManager.updateInodeCheckpoint(
            this.task.id,
            inode,
            currentPosition,
            Array.from(stream.paths)
          );
        }
      }

      this.checkpointManager.updateInodeCheckpoint(
        this.task.id,
        inode,
        currentPosition,
        Array.from(stream.paths)
      );

      console.log(`Completed reading inode ${inode}, new position: ${currentPosition}`);
    } catch (error) {
      console.error(`Error reading file for inode ${inode}:`, error);
    } finally {
      stream.isReading = false;
    }
  }

  public stop() {
    if (this.watcher) {
      this.watcher.close();
    }
    this.removeAllListeners();
  }
}
