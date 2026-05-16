import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import fileType from 'file-type';

const UPLOAD_BASE_DIR = process.env.UPLOAD_DIR || 'uploads';
const CHUNK_SIZE = 5 * 1024 * 1024;
const TEMP_DIR = path.join(UPLOAD_BASE_DIR, 'temp');

interface ChunkUploadParams {
  fileId: string;
  chunkIndex: number;
  totalChunks: number;
  fileName: string;
  fileSize: number;
  fileMd5: string;
  chunk: Buffer;
}

interface MergeFileParams {
  fileId: string;
  fileName: string;
  totalChunks: number;
  fileMd5: string;
}

interface UploadResult {
  success: boolean;
  fileUrl?: string;
  error?: string;
  fileId?: string;
}

class FileUploadService {
  constructor() {
    this.ensureDirectories();
  }

  private ensureDirectories(): void {
    if (!fs.existsSync(UPLOAD_BASE_DIR)) {
      fs.mkdirSync(UPLOAD_BASE_DIR, { recursive: true });
    }
    if (!fs.existsSync(TEMP_DIR)) {
      fs.mkdirSync(TEMP_DIR, { recursive: true });
    }
  }

  public generateFileId(): string {
    return uuidv4();
  }

  public async uploadChunk(params: ChunkUploadParams): Promise<UploadResult> {
    try {
      const { fileId, chunkIndex, chunk, fileName, totalChunks, fileMd5 } = params;

      const chunkDir = path.join(TEMP_DIR, fileId);
      if (!fs.existsSync(chunkDir)) {
        fs.mkdirSync(chunkDir, { recursive: true });
      }

      const chunkPath = path.join(chunkDir, `${chunkIndex}.chunk`);
      
      await fs.promises.writeFile(chunkPath, chunk);

      const chunkMd5 = crypto.createHash('md5').update(chunk).digest('hex');
      
      console.log(`分片上传完成: ${fileId}, 分片: ${chunkIndex}/${totalChunks}, MD5: ${chunkMd5}`);

      return {
        success: true,
        fileId
      };
    } catch (error) {
      console.error('分片上传失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '分片上传失败',
        fileId: params.fileId
      };
    }
  }

  public async mergeFile(params: MergeFileParams): Promise<UploadResult> {
    const { fileId, fileName, totalChunks, fileMd5 } = params;

    try {
      const chunkDir = path.join(TEMP_DIR, fileId);
      const tempMergePath = path.join(TEMP_DIR, `${fileId}_merge.tmp`);

      const writeStream = fs.createWriteStream(tempMergePath);

      for (let i = 0; i < totalChunks; i++) {
        const chunkPath = path.join(chunkDir, `${i}.chunk`);
        if (!fs.existsSync(chunkPath)) {
          throw new Error(`分片缺失: ${i}`);
        }

        const chunkBuffer = await fs.promises.readFile(chunkPath);
        const chunkWriteSuccess = new Promise((resolve, reject) => {
          writeStream.write(chunkBuffer, (error) => {
            if (error) reject(error);
            else resolve(true);
          });
        });
        
        await chunkWriteSuccess;
      }

      await new Promise<void>((resolve, reject) => {
        writeStream.end((error: any) => {
          if (error) reject(error);
          else resolve();
        });
      });

      const mergedBuffer = await fs.promises.readFile(tempMergePath);
      const actualMd5 = crypto.createHash('md5').update(mergedBuffer).digest('hex');

      if (actualMd5 !== fileMd5) {
        throw new Error(`文件校验失败: 期望 ${fileMd5}, 实际 ${actualMd5}`);
      }

      const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
      const finalDir = path.join(UPLOAD_BASE_DIR, dateStr, fileId);
      if (!fs.existsSync(finalDir)) {
        fs.mkdirSync(finalDir, { recursive: true });
      }

      const ext = path.extname(fileName) || '.bin';
      const finalFileName = `${uuidv4()}${ext}`;
      const finalPath = path.join(finalDir, finalFileName);

      await fs.promises.rename(tempMergePath, finalPath);

      await this.cleanupChunks(chunkDir);

      const fileUrl = `/uploads/${dateStr}/${fileId}/${finalFileName}`;

      console.log(`文件合并完成: ${fileId}, URL: ${fileUrl}, MD5: ${actualMd5}`);

      return {
        success: true,
        fileId,
        fileUrl
      };
    } catch (error) {
      console.error('文件合并失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '文件合并失败'
      };
    }
  }

  private async cleanupChunks(chunkDir: string): Promise<void> {
    try {
      if (fs.existsSync(chunkDir)) {
        const files = await fs.promises.readdir(chunkDir);
        for (const file of files) {
          await fs.promises.unlink(path.join(chunkDir, file));
        }
        await fs.promises.rmdir(chunkDir);
      }
    } catch (error) {
      console.error('清理分片文件失败:', error);
    }
  }

  public async getFileInfo(filePath: string): Promise<any> {
    try {
      const fullPath = path.join(UPLOAD_BASE_DIR, filePath);
      const stats = await fs.promises.stat(fullPath);
      const buffer = await fs.promises.readFile(fullPath);
      const md5 = crypto.createHash('md5').update(buffer).digest('hex');
      const type = await fileType.fromFile(fullPath);

      return {
        size: stats.size,
        md5,
        mimeType: type?.mime || 'application/octet-stream',
        ext: type?.ext || 'bin'
      };
    } catch (error) {
      console.error('获取文件信息失败:', error);
      throw error;
    }
  }

  public async deleteFile(filePath: string): Promise<void> {
    try {
      const fullPath = path.join(UPLOAD_BASE_DIR, filePath);
      if (fs.existsSync(fullPath)) {
        await fs.promises.unlink(fullPath);
        const dir = path.dirname(fullPath);
        const files = await fs.promises.readdir(dir);
        if (files.length === 0) {
          await fs.promises.rmdir(dir);
        }
      }
    } catch (error) {
      console.error('删除文件失败:', error);
      throw error;
    }
  }

  public cleanupExpiredChunks(maxAgeHours: number = 24): void {
    try {
      const now = Date.now();
      const maxAgeMs = maxAgeHours * 60 * 60 * 1000;

      if (!fs.existsSync(TEMP_DIR)) {
        return;
      }

      const files = fs.readdirSync(TEMP_DIR);
      for (const file of files) {
        const filePath = path.join(TEMP_DIR, file);
        const stats = fs.statSync(filePath);
        
        if (now - stats.mtimeMs > maxAgeMs) {
          if (stats.isDirectory()) {
            fs.rmSync(filePath, { recursive: true, force: true });
          } else {
            fs.unlinkSync(filePath);
          }
          console.log(`清理过期临时文件: ${filePath}`);
        }
      }
    } catch (error) {
      console.error('清理过期分片失败:', error);
    }
  }
}

export const fileUploadService = new FileUploadService();
export default fileUploadService;
