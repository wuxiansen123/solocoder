import { Router, Request, Response } from 'express';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/database';
import { User } from '../models';
import { config } from '../config';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
const userRepository = AppDataSource.getRepository(User);

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;

    const user = await userRepository.findOne({
      where: [{ username }, { email: username }],
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }

    const token = jwt.sign(
      { userId: user.id, username: user.username, role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ message: '登录失败', error: (error as Error).message });
  }
});

router.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, email, password, fullName } = req.body;

    const existingUser = await userRepository.findOne({
      where: [{ username }, { email }],
    });

    if (existingUser) {
      return res.status(400).json({ message: '用户名或邮箱已存在' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = userRepository.create({
      username,
      email,
      passwordHash,
      fullName,
      role: 'user',
    });

    await userRepository.save(user);

    res.status(201).json({
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
    });
  } catch (error) {
    res.status(500).json({ message: '注册失败', error: (error as Error).message });
  }
});

router.get('/me', authenticate, (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ message: '未认证' });
  }
  res.json({
    id: req.user.id,
    username: req.user.username,
    email: req.user.email,
    fullName: req.user.fullName,
    role: req.user.role,
  });
});

export default router;
