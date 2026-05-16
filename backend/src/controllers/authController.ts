import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import { User } from '../models';
import { config } from '../config';
import { AuthRequest } from '../middleware/auth';

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, phone, password, nickname } = req.body;

    if (!username || !email || !password) {
      res.status(400).json({ code: 400, message: '用户名、邮箱和密码不能为空' });
      return;
    }

    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ username }, { email }]
      }
    });

    if (existingUser) {
      res.status(400).json({ code: 400, message: '用户名或邮箱已存在' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const user = await User.create({
      username,
      email,
      phone,
      password_hash,
      nickname: nickname || username
    });

    const token = jwt.sign(
      { id: user.id.toString(), username: user.username, email: user.email, role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.status(201).json({
      code: 0,
      data: {
        token,
        user: {
          id: user.id.toString(),
          username: user.username,
          email: user.email,
          nickname: user.nickname,
          avatar_url: user.avatar_url,
          role: user.role
        }
      },
      message: '注册成功'
    });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body;

    if (!password || (!username && !email)) {
      res.status(400).json({ code: 400, message: '请提供用户名/邮箱和密码' });
      return;
    }

    const user = await User.findOne({
      where: {
        [Op.or]: [{ username }, { email }]
      }
    });

    if (!user) {
      res.status(401).json({ code: 401, message: '用户名或密码错误' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      res.status(401).json({ code: 401, message: '用户名或密码错误' });
      return;
    }

    if (!user.is_active) {
      res.status(403).json({ code: 403, message: '账号已被禁用' });
      return;
    }

    await user.update({ last_login_at: new Date() });

    const token = jwt.sign(
      { id: user.id.toString(), username: user.username, email: user.email, role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.json({
      code: 0,
      data: {
        token,
        user: {
          id: user.id.toString(),
          username: user.username,
          email: user.email,
          phone: user.phone,
          nickname: user.nickname,
          avatar_url: user.avatar_url,
          department_id: user.department_id?.toString() || null,
          position: user.position,
          status: user.status,
          role: user.role
        }
      },
      message: '登录成功'
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const getCurrentUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id, {
      attributes: { exclude: ['password_hash'] }
    });

    if (!user) {
      res.status(404).json({ code: 404, message: '用户不存在' });
      return;
    }

    res.json({
      code: 0,
      data: {
        id: user.id.toString(),
        username: user.username,
        email: user.email,
        phone: user.phone,
        nickname: user.nickname,
        avatar_url: user.avatar_url,
        department_id: user.department_id?.toString() || null,
        position: user.position,
        status: user.status,
        role: user.role,
        is_active: user.is_active,
        last_login_at: user.last_login_at,
        created_at: user.created_at
      },
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取当前用户错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { nickname, avatar_url, position, phone } = req.body;

    const user = await User.findByPk(req.user!.id);
    if (!user) {
      res.status(404).json({ code: 404, message: '用户不存在' });
      return;
    }

    await user.update({
      nickname: nickname || user.nickname,
      avatar_url: avatar_url || user.avatar_url,
      position: position || user.position,
      phone: phone || user.phone
    });

    res.json({
      code: 0,
      data: {
        id: user.id.toString(),
        username: user.username,
        email: user.email,
        phone: user.phone,
        nickname: user.nickname,
        avatar_url: user.avatar_url,
        position: user.position
      },
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新用户资料错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};