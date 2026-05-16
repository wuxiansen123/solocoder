import { Redis } from 'ioredis';
import { Response } from 'express';
import logger from '../utils/logger';

interface PendingRequest {
  response: Response;
  appId: string;
  envId: string;
  currentVersion: string;
  startTime: number;
  timeout: number;
  timeoutTimer?: NodeJS.Timeout;
  clientSdkVersion?: string;
}

interface ChannelState {
  subscriber: Redis;
  pendingRequests: PendingRequest[];
  lastActivity: number;
  createdTime: number;
  messagesPublished: number;
  messagesDelivered: number;
}

const CHANNEL_PREFIX = 'config:change';
const CHANNEL_IDLE_TIMEOUT = 10 * 60 * 1000;
const MAX_PENDING_PER_CHANNEL = 5000;

export class LongPollChannelPool {
  private subscriberPool: Map<string, ChannelState>;
  private publisher: Redis;
  private redisOptions: any;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(publisher: Redis, redisOptions: any) {
    this.publisher = publisher;
    this.redisOptions = redisOptions;
    this.subscriberPool = new Map();
    this.startIdleChannelCleanup();
    logger.info('[LongPollChannelPool] Initialized');
  }

  private getChannelKey(appId: string, envId: string): string {
    return `${CHANNEL_PREFIX}:${appId}:${envId}`;
  }

  private async ensureChannel(channelKey: string, appId: string, envId: string): Promise<ChannelState> {
    let state = this.subscriberPool.get(channelKey);

    if (!state) {
      logger.info(`[LongPollChannelPool] Creating new channel ${channelKey}`);
      const subscriber = new Redis(this.redisOptions);

      subscriber.on('message', (receivedChannel: string, message: string) => {
        if (receivedChannel === channelKey) {
          this.handleChannelMessage(channelKey, message);
        }
      });

      subscriber.on('error', (error: Error) => {
        logger.error(`[LongPollChannelPool] Channel error for ${channelKey}:`, error);
      });

      await subscriber.subscribe(channelKey);

      state = {
        subscriber,
        pendingRequests: [],
        lastActivity: Date.now(),
        createdTime: Date.now(),
        messagesPublished: 0,
        messagesDelivered: 0,
      };

      this.subscriberPool.set(channelKey, state);
    }

    state.lastActivity = Date.now();
    return state;
  }

  private handleChannelMessage(channelKey: string, message: string): void {
    const state = this.subscriberPool.get(channelKey);
    if (!state) return;

    state.messagesPublished++;
    state.lastActivity = Date.now();

    try {
      const payload = JSON.parse(message);
      const { newVersion, changedKeys, changedValues } = payload;

      logger.debug(`[LongPollChannelPool] Received message on ${channelKey}: ${changedKeys?.length || 0} keys changed`);

      const requestsToRespond: PendingRequest[] = [];
      const remainingRequests: PendingRequest[] = [];

      for (const request of state.pendingRequests) {
        if (request.currentVersion !== newVersion) {
          requestsToRespond.push(request);
        } else {
          remainingRequests.push(request);
        }
      }

      state.pendingRequests = remainingRequests;

      for (const request of requestsToRespond) {
        if (request.timeoutTimer) {
          clearTimeout(request.timeoutTimer);
        }
        this.respondToRequest(request, newVersion, changedKeys, changedValues);
        state.messagesDelivered++;
      }

      logger.debug(`[LongPollChannelPool] Responded to ${requestsToRespond.length} requests, ${remainingRequests.length} remaining`);
    } catch (error) {
      logger.error(`[LongPollChannelPool] Error handling message for ${channelKey}:`, error);
    }
  }

  private respondToRequest(
    request: PendingRequest,
    newVersion: string,
    changedKeys: string[],
    changedValues?: Record<string, any>
  ): void {
    const { response, clientSdkVersion } = request;

    const responsePayload: any = {
      changed: true,
      changedKeys,
      newVersion,
    };

    const supportsIncremental = this.supportsIncrementalSync(clientSdkVersion);
    if (supportsIncremental && changedValues) {
      responsePayload.changedValues = changedValues;
    }

    if (!response.headersSent) {
      response.json({
        code: 0,
        data: responsePayload,
        message: 'success',
      });
    }
  }

  private supportsIncrementalSync(sdkVersion?: string): boolean {
    if (!sdkVersion) return false;
    const majorVersion = parseInt(sdkVersion.split('.')[0], 10);
    return majorVersion >= 2;
  }

  async addRequest(
    appId: string,
    envId: string,
    currentVersion: string,
    response: Response,
    timeout: number = 30000,
    clientSdkVersion?: string
  ): Promise<void> {
    const channelKey = this.getChannelKey(appId, envId);
    const state = await this.ensureChannel(channelKey, appId, envId);

    if (state.pendingRequests.length >= MAX_PENDING_PER_CHANNEL) {
      logger.warn(`[LongPollChannelPool] Channel ${channelKey} at capacity, rejecting request`);
      response.status(503).json({
        code: 503,
        message: 'Channel capacity exceeded, please retry later',
        data: null,
      });
      return;
    }

    const request: PendingRequest = {
      response,
      appId,
      envId,
      currentVersion,
      startTime: Date.now(),
      timeout,
      clientSdkVersion,
    };

    request.timeoutTimer = setTimeout(() => {
      this.handleRequestTimeout(request, channelKey);
    }, timeout);

    state.pendingRequests.push(request);
    logger.debug(`[LongPollChannelPool] Added request to ${channelKey}, total pending: ${state.pendingRequests.length}`);
  }

  private handleRequestTimeout(request: PendingRequest, channelKey: string): void {
    const state = this.subscriberPool.get(channelKey);
    if (state) {
      state.pendingRequests = state.pendingRequests.filter(r => r !== request);
      state.lastActivity = Date.now();
    }

    if (!request.response.headersSent) {
      request.response.json({
        code: 0,
        data: {
          changed: false,
          changedKeys: [],
          newVersion: request.currentVersion,
        },
        message: 'No changes detected',
      });
    }
  }

  async publishChange(
    appId: string,
    envId: string,
    newVersion: string,
    changedKeys: string[],
    changedValues?: Record<string, any>
  ): Promise<void> {
    const channelKey = this.getChannelKey(appId, envId);
    const message = JSON.stringify({
      newVersion,
      changedKeys,
      changedValues,
      timestamp: Date.now(),
    });

    await this.publisher.publish(channelKey, message);
    logger.info(`[LongPollChannelPool] Published change to ${channelKey}: ${changedKeys.length} keys`);
  }

  private startIdleChannelCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanupIdleChannels();
    }, 60 * 1000);
  }

  private cleanupIdleChannels(): void {
    const now = Date.now();
    const channelsToRemove: string[] = [];

    for (const [channelKey, state] of this.subscriberPool) {
      const idleTime = now - state.lastActivity;
      const hasPendingRequests = state.pendingRequests.length > 0;

      if (idleTime > CHANNEL_IDLE_TIMEOUT && !hasPendingRequests) {
        channelsToRemove.push(channelKey);
      }
    }

    for (const channelKey of channelsToRemove) {
      const state = this.subscriberPool.get(channelKey);
      if (state) {
        state.subscriber.unsubscribe(channelKey);
        state.subscriber.disconnect();
        this.subscriberPool.delete(channelKey);
        logger.info(`[LongPollChannelPool] Cleaned up idle channel ${channelKey}`);
      }
    }
  }

  getChannelStats(): any[] {
    const stats: any[] = [];
    for (const [channelKey, state] of this.subscriberPool) {
      stats.push({
        channel: channelKey,
        pendingRequests: state.pendingRequests.length,
        ageMs: Date.now() - state.createdTime,
        idleMs: Date.now() - state.lastActivity,
        messagesPublished: state.messagesPublished,
        messagesDelivered: state.messagesDelivered,
      });
    }
    return stats;
  }

  getTotalPendingRequests(): number {
    let total = 0;
    for (const state of this.subscriberPool.values()) {
      total += state.pendingRequests.length;
    }
    return total;
  }

  getChannelCount(): number {
    return this.subscriberPool.size;
  }

  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    for (const [channelKey, state] of this.subscriberPool) {
      for (const request of state.pendingRequests) {
        if (request.timeoutTimer) {
          clearTimeout(request.timeoutTimer);
        }
        if (!request.response.headersSent) {
          request.response.json({
            code: 0,
            data: {
              changed: false,
              changedKeys: [],
              newVersion: request.currentVersion,
            },
            message: 'Server shutting down',
          });
        }
      }
      state.subscriber.disconnect();
    }

    this.subscriberPool.clear();
    logger.info('[LongPollChannelPool] Shutdown complete');
  }
}

export default LongPollChannelPool;