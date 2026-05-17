import redisClient from '../config/redis';
import { RouteAttributes } from '../models/Route';
import { RouteTrie } from './RouteTrie';

const ROUTES_CACHE_KEY = 'gateway:routes';
const CACHE_TTL = 3600;

export class RouteCacheService {
  private routeTrie: RouteTrie;
  private routes: Map<string, RouteAttributes>;

  constructor() {
    this.routeTrie = new RouteTrie();
    this.routes = new Map();
  }

  async initialize(): Promise<void> {
    await this.loadFromCache();
  }

  private async loadFromCache(): Promise<void> {
    try {
      const cachedRoutes = await redisClient.hGetAll(ROUTES_CACHE_KEY);
      
      this.routeTrie.clear();
      this.routes.clear();

      for (const [id, routeJson] of Object.entries(cachedRoutes)) {
        const route = JSON.parse(routeJson) as RouteAttributes;
        this.routes.set(id, route);
        this.routeTrie.insert(route);
      }
    } catch (error) {
      console.error('Failed to load routes from cache:', error);
    }
  }

  async refreshCache(routes: RouteAttributes[]): Promise<void> {
    try {
      await redisClient.del(ROUTES_CACHE_KEY);
      
      const pipeline = redisClient.multi();
      for (const route of routes) {
        pipeline.hSet(ROUTES_CACHE_KEY, route.id, JSON.stringify(route));
      }
      pipeline.expire(ROUTES_CACHE_KEY, CACHE_TTL);
      await pipeline.exec();

      await this.loadFromCache();
    } catch (error) {
      console.error('Failed to refresh route cache:', error);
    }
  }

  async addRoute(route: RouteAttributes): Promise<void> {
    try {
      await redisClient.hSet(ROUTES_CACHE_KEY, route.id, JSON.stringify(route));
      await redisClient.expire(ROUTES_CACHE_KEY, CACHE_TTL);
      
      this.routes.set(route.id, route);
      this.routeTrie.insert(route);
    } catch (error) {
      console.error('Failed to add route to cache:', error);
    }
  }

  async updateRoute(route: RouteAttributes): Promise<void> {
    try {
      const oldRoute = this.routes.get(route.id);
      if (oldRoute) {
        this.routeTrie.delete(oldRoute);
      }
      
      await redisClient.hSet(ROUTES_CACHE_KEY, route.id, JSON.stringify(route));
      await redisClient.expire(ROUTES_CACHE_KEY, CACHE_TTL);
      
      this.routes.set(route.id, route);
      this.routeTrie.insert(route);
    } catch (error) {
      console.error('Failed to update route in cache:', error);
    }
  }

  async deleteRoute(routeId: string): Promise<void> {
    try {
      const route = this.routes.get(routeId);
      if (route) {
        this.routeTrie.delete(route);
        this.routes.delete(routeId);
      }
      
      await redisClient.hDel(ROUTES_CACHE_KEY, routeId);
    } catch (error) {
      console.error('Failed to delete route from cache:', error);
    }
  }

  matchRoute(path: string, domain?: string): RouteAttributes | null {
    return this.routeTrie.search(path, domain);
  }

  getRouteById(routeId: string): RouteAttributes | undefined {
    return this.routes.get(routeId);
  }

  getAllRoutes(): RouteAttributes[] {
    return Array.from(this.routes.values());
  }
}

export const routeCacheService = new RouteCacheService();
