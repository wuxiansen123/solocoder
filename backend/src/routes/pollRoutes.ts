import { Router, Request, Response } from 'express';
import { App, Environment, ConfigItem, ConfigRelease, ConfigReleaseItem } from '../models';
import { performanceMonitor } from '../services/PerformanceMonitor';
import logger from '../utils/logger';

const router = Router();
const POLL_TIMEOUT = 30000;

router.get('/configs/poll', async (req: any, res: Response) => {
  const startTime = Date.now();
  try {
    const { appId, env, version, timeout = POLL_TIMEOUT } = req.query as any;
    const sdkVersion = req.headers['x-sdk-version'] as string;

    if (!appId || !env) {
      return res.status(400).json({
        code: 400,
        message: 'appId and env are required',
        data: null,
      });
    }

    const app = await App.findOne({ where: { app_id: appId } });
    if (!app) {
      return res.status(404).json({ code: 404, message: 'App not found', data: null });
    }

    const environment = await Environment.findOne({
      where: { app_id: app.id, name: env },
    });
    if (!environment) {
      return res.status(404).json({ code: 404, message: 'Environment not found', data: null });
    }

    const latestRelease = await ConfigRelease.findOne({
      where: { app_id: app.id, env_id: environment.id, publish_status: 'released' },
      order: [['created_at', 'DESC']],
    });

    if (latestRelease && version && latestRelease.version !== version) {
      const releaseItems = await ConfigReleaseItem.findAll({
        where: { release_id: latestRelease.id },
      });

      const changedKeys = releaseItems.map(item => item.config_key);
      const changedValues: Record<string, any> = {};
      for (const item of releaseItems) {
        if (item.new_value !== undefined) {
          changedValues[item.config_key] = item.is_sensitive ? '******' : item.new_value;
        }
      }

      const supportsIncremental = sdkVersion && parseInt(sdkVersion.split('.')[0], 10) >= 2;

      const response: any = {
        changed: true,
        changedKeys,
        newVersion: latestRelease.version,
      };

      if (supportsIncremental) {
        response.changedValues = changedValues;
      }

      performanceMonitor.recordLatency('poll.immediate', Date.now() - startTime);

      return res.json({
        code: 0,
        message: 'Config changed',
        data: response,
      });
    }

    const longPollChannelPool = req.longPollChannelPool;
    if (longPollChannelPool) {
      await longPollChannelPool.addRequest(
        app.id,
        environment.id,
        version || latestRelease?.version || '',
        res,
        parseInt(timeout),
        sdkVersion
      );
      performanceMonitor.recordLatency('poll.pending', Date.now() - startTime);
    } else {
      await legacyPoll(app.id, environment.id, version || '', parseInt(timeout), res);
    }
  } catch (error) {
    logger.error('Poll error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

async function legacyPoll(appId: string, envId: string, version: string, timeout: number, res: Response) {
  try {
    const redis = require('../config/redis').default;
    const channel = `config:change:${appId}:${envId}`;
    const redisSubscriber = redis.duplicate();

    const timeoutPromise = new Promise((resolve) => {
      setTimeout(() => resolve('timeout'), timeout);
    });

    const messagePromise = new Promise((resolve) => {
      redisSubscriber.subscribe(channel, (err: any) => {
        if (err) resolve('error');
      });

      redisSubscriber.on('message', (ch: string) => {
        if (ch === channel) resolve('message');
      });
    });

    await Promise.race([timeoutPromise, messagePromise]);
    await redisSubscriber.quit();

    res.json({
      code: 0,
      message: 'No changes',
      data: {
        changed: false,
        changedKeys: [],
        newVersion: version,
      },
    });
  } catch (error) {
    logger.error('Legacy poll error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
}

router.get('/configs', async (req: any, res: Response) => {
  const startTime = Date.now();
  try {
    const { appId, env } = req.query as any;

    if (!appId || !env) {
      return res.status(400).json({
        code: 400,
        message: 'appId and env are required',
        data: null,
      });
    }

    const app = await App.findOne({ where: { app_id: appId } });
    if (!app) {
      return res.status(404).json({ code: 404, message: 'App not found', data: null });
    }

    const environment = await Environment.findOne({
      where: { app_id: app.id, name: env },
    });
    if (!environment) {
      return res.status(404).json({ code: 404, message: 'Environment not found', data: null });
    }

    const configCache = req.configCache;
    let configMap: Record<string, any>;
    let fromCache = false;

    if (configCache) {
      configMap = await configCache.getMergedConfig(app.id, environment.id);
      fromCache = true;
    } else {
      const configs = await ConfigItem.findAll({
        where: { app_id: app.id, env_id: environment.id },
      });

      configMap = {};
      configs.forEach((config: any) => {
        configMap[config.key] = {
          value: config.is_sensitive ? config.getDecryptedValue() : config.value,
          value_type: config.value_type,
          is_sensitive: config.is_sensitive,
        };
      });
    }

    const latestRelease = await ConfigRelease.findOne({
      where: { app_id: app.id, env_id: environment.id, publish_status: 'released' },
      order: [['created_at', 'DESC']],
    });

    performanceMonitor.recordLatency(`configs.get.${fromCache ? 'cached' : 'direct'}', Date.now() - startTime);

    res.json({
      code: 0,
      message: 'Success',
      data: {
        configs: configMap,
        version: latestRelease?.version,
        fromCache,
      },
    });
  } catch (error) {
    logger.error('Get configs error:', error);
    res.status(500).json({ code: 500, message: 'Internal server error', data: null });
  }
});

export default router;