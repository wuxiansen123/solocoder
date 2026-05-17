import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { ApiUser } from '../models';
import { config } from '../config';
import { Logger } from '../utils/logger';

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      res.status(400).json({ error: '缺少必要参数: username, email, password' });
      return;
    }

    const existingUser = await ApiUser.findOne({
      where: {
        [config.sequelize.Op.or]: [{ username }, { email }],
      },
    });

    if (existingUser) {
      res.status(400).json({ error: '用户名或邮箱已存在' });
      return;
    }

    const user = await ApiUser.create({
      username,
      email,
      password_hash: password,
      role: 'user',
      is_active: true,
    });

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
        },
        token,
      },
    });
  } catch (error) {
    Logger.error('用户注册失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: '缺少必要参数: username, password' });
      return;
    }

    const user = await ApiUser.findOne({
      where: { username },
    });

    if (!user) {
      res.status(401).json({ error: '用户名或密码错误' });
      return;
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      res.status(401).json({ error: '用户名或密码错误' });
      return;
    }

    if (!user.is_active) {
      res.status(403).json({ error: '账户已被禁用' });
      return;
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
        },
        token,
      },
    });
  } catch (error) {
    Logger.error('用户登录失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getCurrentUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      res.status(401).json({ error: '未授权' });
      return;
    }

    const user = await ApiUser.findByPk(userId, {
      attributes: ['id', 'username', 'email', 'role', 'is_active', 'created_at'],
    });

    if (!user) {
      res.status(404).json({ error: '用户不存在' });
      return;
    }

    res.json({ success: true, data: user });
  } catch (error) {
    Logger.error('获取当前用户失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export default {
  register,
  login,
  getCurrentUser,
};
