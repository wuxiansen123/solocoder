import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { config } from '../config';
import { User } from '../models';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post(
  '/register',
  [
    body('username').isLength({ min: 3, max: 50 }),
    body('email').isEmail(),
    body('password').isLength({ min: 6 }),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          code: 400,
          message: 'Validation errors',
          data: errors.array(),
        });
      }

      const { username, email, password, full_name } = req.body;

      const existingUser = await User.findOne({
        where: { $or: [{ username }, { email }] },
      });

      if (existingUser) {
        return res.status(409).json({
          code: 409,
          message: 'Username or email already exists',
          data: null,
        });
      }

      const user = await User.create({
        username,
        email,
        password_hash: password,
        full_name,
        role: 'viewer',
      });

      const token = jwt.sign({ id: user.id }, config.jwt.secret, {
        expiresIn: config.jwt.expiresIn,
      });

      const userData = user.toJSON();
      delete userData.password_hash;

      res.status(201).json({
        code: 0,
        message: 'User registered successfully',
        data: { user: userData, token },
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({
        code: 500,
        message: 'Internal server error',
        data: null,
      });
    }
  }
);

router.post(
  '/login',
  [body('username').notEmpty(), body('password').notEmpty()],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          code: 400,
          message: 'Validation errors',
          data: errors.array(),
        });
      }

      const { username, password } = req.body;

      const user = await User.findOne({ where: { username } });
      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({
          code: 401,
          message: 'Invalid credentials',
          data: null,
        });
      }

      if (!user.is_active) {
        return res.status(403).json({
          code: 403,
          message: 'Account is disabled',
          data: null,
        });
      }

      const token = jwt.sign({ id: user.id }, config.jwt.secret, {
        expiresIn: config.jwt.expiresIn,
      });

      const userData = user.toJSON();
      delete userData.password_hash;

      res.json({
        code: 0,
        message: 'Login successful',
        data: { user: userData, token },
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        code: 500,
        message: 'Internal server error',
        data: null,
      });
    }
  }
);

router.get('/me', authenticate, (req: any, res: Response) => {
  res.json({
    code: 0,
    message: 'Success',
    data: { user: req.user },
  });
});

export default router;
