import { Request, Response } from 'express';
import { Plugin, PluginConfig } from './plugin.interface';
import { HeaderTransformPlugin } from './headerTransform.plugin';
import { PathRewritePlugin } from './pathRewrite.plugin';
import { CorsPlugin } from './cors.plugin';

export class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  private pluginConfigs: Map<string, PluginConfig> = new Map();

  constructor() {
    this.registerPlugin(new HeaderTransformPlugin());
    this.registerPlugin(new PathRewritePlugin());
    this.registerPlugin(new CorsPlugin());
  }

  registerPlugin(plugin: Plugin): void {
    this.plugins.set(plugin.name, plugin);
  }

  setPluginConfig(pluginName: string, config: PluginConfig): void {
    this.pluginConfigs.set(pluginName, config);
  }

  async applyRequestPlugins(req: Request, pluginNames: string[]): Promise<Request> {
    const sortedPlugins = this.getSortedPlugins(pluginNames);

    for (const plugin of sortedPlugins) {
      if (plugin.onRequest) {
        const config = this.pluginConfigs.get(plugin.name) || {};
        req = await plugin.onRequest(req, config);
      }
    }

    return req;
  }

  async applyResponsePlugins(res: Response, pluginNames: string[]): Promise<Response> {
    const sortedPlugins = this.getSortedPlugins(pluginNames).reverse();

    for (const plugin of sortedPlugins) {
      if (plugin.onResponse) {
        const config = this.pluginConfigs.get(plugin.name) || {};
        res = await plugin.onResponse(res, config);
      }
    }

    return res;
  }

  private getSortedPlugins(pluginNames: string[]): Plugin[] {
    return pluginNames
      .map(name => this.plugins.get(name))
      .filter((plugin): plugin is Plugin => plugin !== undefined)
      .sort((a, b) => a.priority - b.priority);
  }
}

export const pluginManager = new PluginManager();
