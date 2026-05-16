import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import ApiApp from '../models/ApiApp';

declare global {
  namespace Express {
    interface Request {
      apiApp?: ApiApp;
    }
  }
}

export const apiAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const appKey = req.headers['x-app-key'] as string;
    const timestamp = req.headers['x-timestamp'] as string;
    const signature = req.headers['x-signature'] as string;

    if (!appKey || !timestamp || !signature) {
      return res.status(401).json({
        code: 401,
        message: 'Missing authentication headers'
      });
    }

    const timestampNum = parseInt(timestamp);
    const now = Date.now();
    if (Math.abs(now - timestampNum) > 5 * 60 * 1000) {
      return res.status(401).json({
        code: 401,
        message: 'Request expired'
      });
    }

    const apiApp = await ApiApp.findOne({
      where: { app_key: appKey, status: 'enabled' }
    });

    if (!apiApp) {
      return res.status(401).json({
        code: 401,
        message: 'Invalid app key'
      });
    }

    const method = req.method.toUpperCase();
    const path = req.path;
    const body = JSON.stringify(req.body || {});
    
    const signatureString = `${method}\n${path}\n${timestamp}\n${body}`;
    const expectedSignature = crypto
      .createHmac('sha256', apiApp.app_secret)
      .update(signatureString)
      .digest('hex');

    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      return res.status(401).json({
        code: 401,
        message: 'Invalid signature'
      });
    }

    req.apiApp = apiApp;
    next();
  } catch (error) {
    console.error('API auth error:', error);
    res.status(500).json({
      code: 500,
      message: 'Internal server error'
    });
  }
};