import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import App from '../models/App';

export interface AuthContext {
  appId?: string;
  userId?: string;
  apiKey?: string;
  authType: 'jwt' | 'apikey' | 'oauth2' | 'none';
}

declare global {
  namespace Express {
    interface Request {
      authContext?: AuthContext;
    }
  }
}

export const gatewayAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const apiKeyHeader = req.headers['x-api-key'] as string;

  try {
    if (apiKeyHeader) {
      await validateApiKey(req, apiKeyHeader);
      return next();
    }

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      
      try {
        const decoded = jwt.decode(token);
        if (decoded && typeof decoded === 'object') {
          const app = await App.findOne({
            where: { status: 'active' }
          });
          
          if (app) {
            try {
              const verified = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
              req.authContext = {
                appId: app.id,
                userId: verified.sub || verified.userId,
                authType: 'jwt'
              };
              req.headers['x-user-id'] = verified.sub || verified.userId || '';
              return next();
            } catch (jwtError) {
            }
          }
        }
      } catch (decodeError) {
      }
    }

    req.authContext = { authType: 'none' };
    next();
  } catch (error) {
    res.status(401).json({ error: 'Authentication failed' });
  }
};

async function validateApiKey(req: Request, apiKey: string): Promise<void> {
  const app = await App.findOne({
    where: {
      apiKey,
      status: 'active'
    }
  });

  if (!app) {
    throw new Error('Invalid API key');
  }

  const clientIp = getClientIp(req);
  if (app.allowedIps && app.allowedIps.length > 0 && !app.allowedIps.includes(clientIp)) {
    throw new Error('IP not allowed');
  }

  const referer = req.headers.referer;
  if (app.allowedReferers && app.allowedReferers.length > 0) {
    if (!referer || !app.allowedReferers.some(allowed => referer.includes(allowed))) {
      throw new Error('Referer not allowed');
    }
  }

  req.authContext = {
    appId: app.id,
    apiKey,
    authType: 'apikey'
  };
  req.headers['x-app-id'] = app.id;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'] as string;
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || '';
}
