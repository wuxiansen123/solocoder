import { Request } from 'express';
import { Plugin, PluginConfig } from './plugin.interface';

export class PathRewritePlugin implements Plugin {
  name = 'path-rewrite';
  priority = 50;

  async onRequest(req: Request, config: PluginConfig): Promise<Request> {
    if (config.rules && Array.isArray(config.rules)) {
      for (const rule of config.rules) {
        const regex = new RegExp(rule.match);
        if (regex.test(req.path)) {
          req.url = req.path.replace(regex, rule.replace);
          break;
        }
      }
    }

    if (config.prefix) {
      req.url = config.prefix + req.path;
    }

    if (config.stripPrefix) {
      const prefix = config.stripPrefix;
      if (req.path.startsWith(prefix)) {
        req.url = req.path.slice(prefix.length);
      }
    }

    return req;
  }
}
