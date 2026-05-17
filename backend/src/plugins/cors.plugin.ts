import { Request, Response } from 'express';
import { Plugin, PluginConfig } from './plugin.interface';

export class CorsPlugin implements Plugin {
  name = 'cors';
  priority = 10;

  async onRequest(req: Request, config: PluginConfig): Promise<Request> {
    if (req.method === 'OPTIONS') {
      const res = (req as any).res as Response;
      this.applyCorsHeaders(res, config);
      res.status(204).send();
    }
    return req;
  }

  async onResponse(res: Response, config: PluginConfig): Promise<Response> {
    this.applyCorsHeaders(res, config);
    return res;
  }

  private applyCorsHeaders(res: Response, config: PluginConfig): void {
    const origin = config.origin || '*';
    const methods = config.methods || 'GET,HEAD,PUT,PATCH,POST,DELETE';
    const headers = config.allowedHeaders || 'Content-Type,Authorization';

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader('Access-Control-Allow-Headers', headers);

    if (config.credentials) {
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }

    if (config.maxAge) {
      res.setHeader('Access-Control-Max-Age', config.maxAge.toString());
    }

    if (config.exposedHeaders) {
      res.setHeader('Access-Control-Expose-Headers', config.exposedHeaders);
    }
  }
}
