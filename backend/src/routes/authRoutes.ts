import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import config from '../config';
import { User } from '../models';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({
      where: { username },
    });

    if (!user) {
      return res.status(401).json({
        code: 401,
        message: '用户名或密码错误',
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        code: 401,
        message: '用户名或密码错误',
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        code: 403,
        message: '账户已被禁用',
      });
    }

    await user.update({ last_login_at: new Date() });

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
      code: 0,
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          name: user.name,
          role: user.role,
          avatar_url: user.avatar_url,
        },
      },
      message: '登录成功',
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, email, password, name } = req.body;

    const existingUser = await User.findOne({
      where: {
        username,
      },
    });

    if (existingUser) {
      return res.status(400).json({
        code: 400,
        message: '用户名已存在',
      });
    }

    const existingEmail = await User.findOne({
      where: {
        email,
      },
    });

    if (existingEmail) {
      return res.status(400).json({
        code: 400,
        message: '邮箱已被注册',
      });
    }

    const user = await User.create({
      username,
      email,
      password_hash: password,
      name,
      role: 'employee',
      is_active: true,
    });

    res.json({
      code: 0,
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
      },
      message: '注册成功',
    });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/profile', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findByPk(req.user?.id, {
      attributes: { exclude: ['password_hash', 'deleted_at'] },
    });

    if (!user) {
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
      });
    }

    res.json({
      code: 0,
      data: user,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.put('/profile', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { name, avatar_url, old_password, new_password } = req.body;
    const user = await User.findByPk(req.user?.id);

    if (!user) {
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
      });
    }

    const updateData: any = { name, avatar_url };

    if (old_password && new_password) {
      const isValidPassword = await bcrypt.compare(old_password, user.password_hash);
      if (!isValidPassword) {
        return res.status(400).json({
          code: 400,
          message: '原密码错误',
        });
      }
      updateData.password_hash = new_password;
    }

    await user.update(updateData);

    res.json({
      code: 0,
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
      },
      message: '更新成功',
    });
  } catch (error) {
    console.error('更新用户信息错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

export default router;
