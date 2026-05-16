import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { File } from '../models';
import { AuthRequest } from '../middleware/auth';
import { config } from '../config';

const uploadDir = config.file.uploadPath || './uploads';

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const date = new Date();
    const dateDir = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const fullPath = path.join(uploadDir, dateDir);
    
    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(fullPath, { recursive: true });
    }
    
    cb(null, fullPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = config.file.allowedTypes || [];
  if (allowedTypes.length === 0 || allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('不支持的文件类型'));
  }
};

export const upload = multer({
  storage,
  limits: {
    fileSize: config.file.maxSize || 524288000
  },
  fileFilter
});

export const uploadFile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    if (!req.file) {
      res.status(400).json({ code: 400, message: '未选择文件' });
      return;
    }

    const fileRecord = await File.create({
      user_id: userId,
      filename: req.file.originalname,
      file_size: BigInt(req.file.size),
      mime_type: req.file.mimetype,
      storage_path: req.file.path
    });

    res.status(201).json({
      code: 0,
      data: {
        id: fileRecord.id.toString(),
        filename: fileRecord.filename,
        file_size: fileRecord.file_size.toString(),
        mime_type: fileRecord.mime_type,
        url: `/api/files/${fileRecord.id}/download`,
        created_at: fileRecord.created_at
      },
      message: '上传成功'
    });
  } catch (error) {
    console.error('上传文件错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const downloadFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const file = await File.findByPk(id);
    if (!file) {
      res.status(404).json({ code: 404, message: '文件不存在' });
      return;
    }

    if (!fs.existsSync(file.storage_path)) {
      res.status(404).json({ code: 404, message: '文件已被删除' });
      return;
    }

    res.download(file.storage_path, file.filename, (err) => {
      if (err) {
        console.error('下载文件错误:', err);
        res.status(500).json({ code: 500, message: '下载失败' });
      }
    });
  } catch (error) {
    console.error('下载文件错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const previewFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const file = await File.findByPk(id);
    if (!file) {
      res.status(404).json({ code: 404, message: '文件不存在' });
      return;
    }

    if (!fs.existsSync(file.storage_path)) {
      res.status(404).json({ code: 404, message: '文件已被删除' });
      return;
    }

    res.setHeader('Content-Type', file.mime_type);
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    
    const fileStream = fs.createReadStream(file.storage_path);
    fileStream.pipe(res);
  } catch (error) {
    console.error('预览文件错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const deleteFile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const file = await File.findByPk(id);
    if (!file) {
      res.status(404).json({ code: 404, message: '文件不存在' });
      return;
    }

    if (file.user_id !== userId && req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
      res.status(403).json({ code: 403, message: '无权限删除' });
      return;
    }

    if (fs.existsSync(file.storage_path)) {
      fs.unlinkSync(file.storage_path);
    }

    if (file.thumbnail_path && fs.existsSync(file.thumbnail_path)) {
      fs.unlinkSync(file.thumbnail_path);
    }

    await file.destroy();

    res.json({ code: 0, message: '删除成功' });
  } catch (error) {
    console.error('删除文件错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const getMyFiles = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { page = 1, limit = 20 } = req.query;

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await File.findAndCountAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
      limit: Number(limit),
      offset
    });

    res.json({
      code: 0,
      data: {
        list: rows.map(file => ({
          id: file.id.toString(),
          filename: file.filename,
          file_size: file.file_size.toString(),
          mime_type: file.mime_type,
          url: `/api/files/${file.id}/download`,
          thumbnail_url: file.thumbnail_path ? `/api/files/${file.id}/thumbnail` : null,
          created_at: file.created_at
        })),
        total: count,
        page: Number(page),
        limit: Number(limit)
      },
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取文件列表错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};