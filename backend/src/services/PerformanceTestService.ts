import { RadixTree } from './RadixTree';
import { CachedRoute } from './RouteCacheServiceV2';
import { RateLimitMiddlewareV2 } from '../middleware/rateLimit.middleware.v2';

export class PerformanceTestService {
  private static instance: PerformanceTestService;

  public static getInstance(): PerformanceTestService {
    if (!PerformanceTestService.instance) {
      PerformanceTestService.instance = new PerformanceTestService();
    }
    return PerformanceTestService.instance;
  }

  public async testRadixTreePerformance(routeCount: number = 100, requestCount: number = 100000): Promise<{
    buildTimeMs: number;
    matchTimeMs: number;
    matchThroughput: number;
    avgMatchTimeUs: number;
  }> {
    console.log(`Starting Radix Tree performance test: ${routeCount} routes, ${requestCount} requests`);

    const routes = this.generateTestRoutes(routeCount);
    const tree = new RadixTree();

    const buildStartTime = process.hrtime.bigint();
    for (const route of routes) {
      tree.insert(route);
    }
    const buildEndTime = process.hrtime.bigint();
    const buildTimeMs = Number(buildEndTime - buildStartTime) / 1000000;

    const testPaths = this.generateTestPaths(requestCount);
    const matchStartTime = process.hrtime.bigint();

    let matchCount = 0;
    for (const path of testPaths) {
      const result = tree.match('*', path, {});
      if (result) matchCount++;
    }

    const matchEndTime = process.hrtime.bigint();
    const matchTimeMs = Number(matchEndTime - matchStartTime) / 1000000;
    const matchThroughput = requestCount / (matchTimeMs / 1000);
    const avgMatchTimeUs = (matchTimeMs * 1000) / requestCount;

    console.log(`  Build time: ${buildTimeMs.toFixed(2)}ms`);
    console.log(`  Match time: ${matchTimeMs.toFixed(2)}ms`);
    console.log(`  Match throughput: ${matchThroughput.toFixed(0)} req/s`);
    console.log(`  Avg match time: ${avgMatchTimeUs.toFixed(3)}μs`);
    console.log(`  Matched ${matchCount}/${requestCount} requests`);

    return {
      buildTimeMs,
      matchTimeMs,
      matchThroughput,
      avgMatchTimeUs,
    };
  }

  public async testRateLimitPerformance(requestCount: number = 100000): Promise<{
    totalTimeMs: number;
    throughput: number;
    avgTimeUs: number;
  }> {
    console.log(`Starting Rate Limit performance test: ${requestCount} requests`);

    const rateLimiter = RateLimitMiddlewareV2.getInstance();
    const middleware = rateLimiter.middleware({
      requestsPerSecond: 10000,
      burstMultiplier: 10,
    });

    const startTime = process.hrtime.bigint();

    for (let i = 0; i < requestCount; i++) {
      const req = { ip: '127.0.0.1' } as any;
      const res = {
        setHeader: () => {},
        status: () => ({ json: () => {} }),
      } as any;
      const next = () => {};

      await middleware(req, res, next);
    }

    const endTime = process.hrtime.bigint();
    const totalTimeMs = Number(endTime - startTime) / 1000000;
    const throughput = requestCount / (totalTimeMs / 1000);
    const avgTimeUs = (totalTimeMs * 1000) / requestCount;

    console.log(`  Total time: ${totalTimeMs.toFixed(2)}ms`);
    console.log(`  Throughput: ${throughput.toFixed(0)} req/s`);
    console.log(`  Avg time per request: ${avgTimeUs.toFixed(3)}μs`);

    return {
      totalTimeMs,
      throughput,
      avgTimeUs,
    };
  }

  private generateTestRoutes(count: number): CachedRoute[] {
    const routes: CachedRoute[] = [];
    const pathPatterns = [
      '/api/users',
      '/api/orders',
      '/api/products',
      '/api/v1/users',
      '/api/v1/orders',
      '/api/v2/users',
      '/internal/health',
      '/internal/metrics',
    ];

    for (let i = 0; i < count; i++) {
      const patternIndex = i % pathPatterns.length;
      const suffix = Math.floor(i / pathPatterns.length) > 0 ? `/${i}` : '';
      routes.push({
        id: `route_${i}`,
        name: `Route ${i}`,
        pathPrefix: `${pathPatterns[patternIndex]}${suffix}`,
        targetUrl: 'http://localhost:8080',
        priority: count - i,
        enabled: true,
      });
    }

    return routes;
  }

  private generateTestPaths(count: number): string[] {
    const paths: string[] = [];
    const basePaths = [
      '/api/users',
      '/api/orders',
      '/api/products',
      '/api/v1/users/123',
      '/api/v1/orders/456',
      '/api/v2/users/789',
      '/internal/health',
      '/internal/metrics',
      '/not-found',
    ];

    for (let i = 0; i < count; i++) {
      const basePath = basePaths[i % basePaths.length];
      paths.push(basePath);
    }

    return paths;
  }

  public async runAllTests(): Promise<void> {
    console.log('='.repeat(60));
    console.log('Running Performance Tests for V2 Architecture');
    console.log('='.repeat(60));
    console.log('');

    console.log('--- Radix Tree Routing Test ---');
    await this.testRadixTreePerformance(100, 100000);
    console.log('');

    console.log('--- Rate Limiter Performance Test ---');
    await this.testRateLimitPerformance(100000);
    console.log('');

    console.log('='.repeat(60));
    console.log('All performance tests completed!');
    console.log('='.repeat(60));
  }
}

export const performanceTestService = PerformanceTestService.getInstance();
