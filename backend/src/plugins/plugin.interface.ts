import { Request, Response } from 'express';

export interface PluginConfig {
  [key: string]: any;
}

export interface Plugin {
  name: string;
  priority: number;
  
  onRequest?(req: Request, config: PluginConfig): Promise<Request>;
  onResponse?(res: Response, config: PluginConfig): Promise<Response>;
}
