import { Request, Response } from 'express';
import { Plugin, PluginConfig } from './plugin.interface';

export class HeaderTransformPlugin implements Plugin {
  name = 'header-transform';
  priority = 100;

  async onRequest(req: Request, config: PluginConfig): Promise<Request> {
    if (config.add) {
      for (const [key, value] of Object.entries(config.add)) {
        req.headers[key.toLowerCase()] = value as string;
      }
    }

    if (config.remove && Array.isArray(config.remove)) {
      for (const key of config.remove) {
        delete req.headers[key.toLowerCase()];
      }
    }

    if (config.rename) {
      for (const [oldKey, newKey] of Object.entries(config.rename)) {
        if (req.headers[oldKey.toLowerCase()]) {
          req.headers[newKey as string] = req.headers[oldKey.toLowerCase()];
          delete req.headers[oldKey.toLowerCase()];
        }
      }
    }

    return req;
  }

  async onResponse(res: Response, config: PluginConfig): Promise<Response> {
    if (config.addResponse) {
      for (const [key, value] of Object.entries(config.addResponse)) {
        res.setHeader(key, value as string);
      }
    }

    if (config.removeResponse && Array.isArray(config.removeResponse)) {
      for (const key of config.removeResponse) {
        res.removeHeader(key);
      }
    }

    return res;
  }
}
