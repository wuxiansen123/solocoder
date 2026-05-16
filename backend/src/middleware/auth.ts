import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { User, AppMember } from '../models';

export interface AuthRequest extends Request {
  user?: any;
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        code: 401,
        message: 'Authorization header is required',
        data: null,
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, config.jwt.secret);

    const user = await User.findByPk(decoded.id);
    if (!user) {
      return res.status(401).json({
        code: 401,
        message: 'User not found',
        data: null,
      });
    }

    const userData = user.toJSON();
    delete userData.password_hash;
    req.user = userData;
    next();
  } catch (error) {
    return res.status(401).json({
      code: 401,
      message: 'Invalid or expired token',
      data: null,
    });
  }
}

const roleHierarchy: Record<string, string[]> = {
  admin: ['admin', 'owner', 'approver', 'viewer'],
  owner: ['owner', 'approver', 'viewer'],
  approver: ['approver', 'viewer'],
  viewer: ['viewer'],
};

export function checkAppPermission(requiredRole: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.user.id;
      const appId = req.params.appId;

      if (req.user.role === 'admin') {
        return next();
      }

      const membership = await AppMember.findOne({
        where: { app_id: appId, user_id: userId },
      });

      if (!membership) {
        return res.status(403).json({
          code: 403,
          message: 'You do not have permission to access this app',
          data: null,
        });
      }

      const allowedRoles = roleHierarchy[membership.role] || [];
      if (!allowedRoles.includes(requiredRole)) {
        return res.status(403).json({
          code: 403,
          message: 'Insufficient permissions',
          data: null,
        });
      }

      next();
    } catch (error) {
      res.status(500).json({
        code: 500,
        message: 'Internal server error',
        data: null,
      });
    }
  };
}
