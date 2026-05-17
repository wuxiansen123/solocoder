import { LRUCache } from 'lru-cache';
import redisClient from '../config/redis';
import Route from '../models/Route';
import { RadixTree } from './RadixTree';

export interface CachedRoute {
  id: string;
  name: string;
  domain?: string;
  pathPrefix: string;
  targetUrl: string;
  priority: number;
  headers?: Record<string, string>;
  enabled: boolean;
  version?: number;
}

export class RouteCacheServiceV2 {
  private static instance: RouteCacheServiceV2;
  private localCache: LRUCache<string, CachedRoute>;
  private radixTree: RadixTree;
  private routeVersion: number = 0;
  private isInitialized: boolean = false;
  private pubSubSubscriber: any = null;

  private readonly REDIS_KEY = 'gateway:routes';
  private readonly REDIS_VERSION_KEY = 'gateway:routes:version';
  private readonly PUBSUB_CHANNEL = 'gateway:route:change';

  private constructor() {
    this.localCache = new LRUCache({
      max: 1000,
      ttl: 60000,
      updateAgeOnGet: true,
    });
    this.radixTree = new RadixTree();
  }

  public static getInstance(): RouteCacheServiceV2 {
    if (!RouteCacheServiceV2.instance) {
      RouteCacheServiceV2.instance = new RouteCacheServiceV2();
    }
    return RouteCacheServiceV2.instance;
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    await this.loadAllRoutesFromDB();
    await this.subscribeToChanges();
    this.isInitialized = true;
    console.log('RouteCacheServiceV2 initialized with 3-tier cache architecture');
  }

  private async loadAllRoutesFromDB(): Promise<void> {
    const routes = await Route.findAll({
      where: { enabled: true },
      order: [['priority', 'DESC']],
    });

    const cachedRoutes: CachedRoute[] = routes.map(route => ({
      id: route.id,
      name: route.name,
      domain: route.domain,
      pathPrefix: route.pathPrefix,
      targetUrl: route.targetUrl,
      priority: route.priority,
      headers: route.headers,
      enabled: route.enabled,
      version: this.routeVersion,
    }));

    for (const route of cachedRoutes) {
      this.localCache.set(route.id, route);
      this.radixTree.insert(route);
    }

    await this.syncToRedis(cachedRoutes);
    console.log(`Loaded ${cachedRoutes.length} routes into cache and radix tree`);
  }

  private async syncToRedis(routes: CachedRoute[]): Promise<void> {
    const pipeline = redisClient.multi();
    pipeline.del(this.REDIS_KEY);

    for (const route of routes) {
      pipeline.hSet(this.REDIS_KEY, route.id, JSON.stringify(route));
    }

    pipeline.set(this.REDIS_VERSION_KEY, this.routeVersion.toString());
    await pipeline.exec();
  }

  private async subscribeToChanges(): Promise<void> {
    try {
      this.pubSubSubscriber = redisClient.duplicate();
      await this.pubSubSubscriber.connect();

      await this.pubSubSubscriber.subscribe(this.PUBSUB_CHANNEL, (message: string) => {
        this.handleRouteChangeNotification(message).catch(err =>
          console.error('Error handling route change notification:', err)
        );
      });

      console.log(`Subscribed to PubSub channel: ${this.PUBSUB_CHANNEL}`);
    } catch (error) {
      console.error('Failed to subscribe to route changes:', error);
    }
  }

  private async handleRouteChangeNotification(message: string): Promise<void> {
    const { type, routeId, version } = JSON.parse(message);

    if (version <= this.routeVersion) {
      return;
    }

    this.routeVersion = version;

    switch (type) {
      case 'CREATE':
      case 'UPDATE':
        await this.refreshRoute(routeId);
        break;
      case 'DELETE':
        await this.removeRoute(routeId);
        break;
      case 'FULL_REFRESH':
        await this.fullRefresh();
        break;
    }

    console.log(`Route change applied: ${type} ${routeId}, version: ${version}`);
  }

  public async matchRoute(domain: string, path: string, headers: Record<string, string>): Promise<CachedRoute | null> {
    const matchedRoute = this.radixTree.match(domain, path, headers);

    if (matchedRoute) {
      this.localCache.get(matchedRoute.id);
      return matchedRoute;
    }

    return null;
  }

  public async addRoute(route: CachedRoute): Promise<void> {
    route.version = ++this.routeVersion;
    this.localCache.set(route.id, route);
    this.radixTree.insert(route);

    await redisClient.hSet(this.REDIS_KEY, route.id, JSON.stringify(route));
    await redisClient.set(this.REDIS_VERSION_KEY, this.routeVersion.toString());

    await this.publishChange('UPDATE', route.id);
  }

  public async removeRoute(routeId: string): Promise<void> {
    this.localCache.delete(routeId);
    this.radixTree.remove(routeId);
    this.routeVersion++;

    await redisClient.hDel(this.REDIS_KEY, routeId);
    await redisClient.set(this.REDIS_VERSION_KEY, this.routeVersion.toString());

    await this.publishChange('DELETE', routeId);
  }

  public async refreshRoute(routeId: string): Promise<void> {
    try {
      const routeData = await redisClient.hGet(this.REDIS_KEY, routeId);
      if (routeData) {
        const route = JSON.parse(routeData) as CachedRoute;
        this.localCache.set(routeId, route);
        this.radixTree.insert(route);
      } else {
        const dbRoute = await Route.findByPk(routeId);
        if (dbRoute) {
          const cachedRoute: CachedRoute = {
            id: dbRoute.id,
            name: dbRoute.name,
            domain: dbRoute.domain,
            pathPrefix: dbRoute.pathPrefix,
            targetUrl: dbRoute.targetUrl,
            priority: dbRoute.priority,
            headers: dbRoute.headers,
            enabled: dbRoute.enabled,
            version: this.routeVersion,
          };
          this.localCache.set(routeId, cachedRoute);
          this.radixTree.insert(cachedRoute);
        }
      }
    } catch (error) {
      console.error(`Error refreshing route ${routeId}:`, error);
    }
  }

  public async fullRefresh(): Promise<void> {
    this.localCache.clear();
    this.radixTree = new RadixTree();
    await this.loadAllRoutesFromDB();
  }

  private async publishChange(type: string, routeId: string): Promise<void> {
    const message = JSON.stringify({
      type,
      routeId,
      version: this.routeVersion,
      timestamp: Date.now(),
    });

    await redisClient.publish(this.PUBSUB_CHANNEL, message);
  }

  public getStats(): { localCacheSize: number; treeNodeCount: number; version: number } {
    return {
      localCacheSize: this.localCache.size,
      treeNodeCount: this.radixTree.getNodeCount(),
      version: this.routeVersion,
    };
  }

  public async shutdown(): Promise<void> {
    if (this.pubSubSubscriber) {
      await this.pubSubSubscriber.unsubscribe(this.PUBSUB_CHANNEL);
      await this.pubSubSubscriber.quit();
    }
  }
}

export const routeCacheServiceV2 = RouteCacheServiceV2.getInstance();
