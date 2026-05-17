import fs from 'fs';
import { EventEmitter } from 'events';

export interface InodeStream {
  inode: number;
  nlink: number;
  paths: Set<string>;
  position: number;
  stream?: fs.ReadStream;
  isReading: boolean;
  lastModified: number;
  createdAt: number;
}

export class InodeManager extends EventEmitter {
  private static instance: InodeManager;
  private inodeStreams: Map<number, InodeStream> = new Map();
  private pathToInode: Map<string, number> = new Map();

  private constructor() {
    super();
  }

  public static getInstance(): InodeManager {
    if (!InodeManager.instance) {
      InodeManager.instance = new InodeManager();
    }
    return InodeManager.instance;
  }

  public async registerPath(filePath: string, initialPosition: number = 0): Promise<{ inode: number; isNew: boolean }> {
    const stats = await fs.promises.stat(filePath);
    const inode = stats.ino;

    const existingInode = this.pathToInode.get(filePath);
    if (existingInode && existingInode !== inode) {
      this.unregisterPath(filePath, existingInode);
    }

    let stream = this.inodeStreams.get(inode);
    const isNew = !stream;

    if (!stream) {
      stream = {
        inode,
        nlink: stats.nlink,
        paths: new Set(),
        position: initialPosition,
        isReading: false,
        lastModified: stats.mtime.getTime(),
        createdAt: Date.now()
      };
      this.inodeStreams.set(inode, stream);
      console.log(`Created new inode stream: ${inode} (nlink: ${stats.nlink})`);
    }

    stream.paths.add(filePath);
    stream.nlink = stats.nlink;
    this.pathToInode.set(filePath, inode);

    if (!isNew) {
      console.log(`Path ${filePath} registered to existing inode: ${inode} (total paths: ${stream.paths.size})`);
    }

    return { inode, isNew };
  }

  public unregisterPath(filePath: string, inode?: number): boolean {
    const targetInode = inode || this.pathToInode.get(filePath);
    if (!targetInode) return false;

    const stream = this.inodeStreams.get(targetInode);
    if (!stream) return false;

    stream.paths.delete(filePath);
    this.pathToInode.delete(filePath);

    if (stream.paths.size === 0) {
      if (stream.stream) {
        stream.stream.destroy();
      }
      this.inodeStreams.delete(targetInode);
      console.log(`Removed inode stream: ${targetInode} (no more paths)`);
    }

    return true;
  }

  public getStream(inode: number): InodeStream | undefined {
    return this.inodeStreams.get(inode);
  }

  public getInodeForPath(filePath: string): number | undefined {
    return this.pathToInode.get(filePath);
  }

  public getPathsForInode(inode: number): string[] {
    const stream = this.inodeStreams.get(inode);
    return stream ? Array.from(stream.paths) : [];
  }

  public updatePosition(inode: number, position: number): void {
    const stream = this.inodeStreams.get(inode);
    if (stream) {
      stream.position = position;
    }
  }

  public setReading(inode: number, isReading: boolean): void {
    const stream = this.inodeStreams.get(inode);
    if (stream) {
      stream.isReading = isReading;
    }
  }

  public isPathRegistered(filePath: string): boolean {
    return this.pathToInode.has(filePath);
  }

  public hasInode(inode: number): boolean {
    return this.inodeStreams.has(inode);
  }

  public getAllInodes(): number[] {
    return Array.from(this.inodeStreams.keys());
  }

  public clear(): void {
    for (const stream of this.inodeStreams.values()) {
      if (stream.stream) {
        stream.stream.destroy();
      }
    }
    this.inodeStreams.clear();
    this.pathToInode.clear();
  }
}
