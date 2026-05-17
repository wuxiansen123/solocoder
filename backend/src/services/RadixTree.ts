import { CachedRoute } from './RouteCacheServiceV2';

interface RadixTreeNode {
  segment: string;
  children: Map<string, RadixTreeNode>;
  paramChild?: RadixTreeNode;
  wildcardChild?: RadixTreeNode;
  routes: CachedRoute[];
  isParam: boolean;
  paramName?: string;
  compiledPattern?: RegExp;
}

export class RadixTree {
  private root: Map<string, RadixTreeNode>;
  private nodeCount: number = 0;
  private routeMap: Map<string, { domain: string; path: string }>;

  constructor() {
    this.root = new Map();
    this.routeMap = new Map();
  }

  public insert(route: CachedRoute): void {
    const domain = route.domain || '*';
    const pathSegments = this.normalizePath(route.pathPrefix);

    this.remove(route.id);
    this.routeMap.set(route.id, { domain, path: route.pathPrefix });

    let domainNode = this.root.get(domain);
    if (!domainNode) {
      domainNode = this.createNode(domain, false);
      this.root.set(domain, domainNode);
    }

    let currentNode = domainNode;
    for (const segment of pathSegments) {
      if (segment.startsWith(':')) {
        const paramName = segment.slice(1);
        if (!currentNode.paramChild) {
          currentNode.paramChild = this.createNode(segment, true, paramName);
        }
        currentNode = currentNode.paramChild;
      } else if (segment === '*') {
        if (!currentNode.wildcardChild) {
          currentNode.wildcardChild = this.createNode('*', false);
        }
        currentNode = currentNode.wildcardChild;
      } else {
        let childNode = currentNode.children.get(segment);
        if (!childNode) {
          childNode = this.createNode(segment, false);
          currentNode.children.set(segment, childNode);
        }
        currentNode = childNode;
      }
    }

    const existingIndex = currentNode.routes.findIndex(r => r.id === route.id);
    if (existingIndex >= 0) {
      currentNode.routes[existingIndex] = route;
    } else {
      currentNode.routes.push(route);
      currentNode.routes.sort((a, b) => b.priority - a.priority);
    }

    if (route.domain && route.domain !== '*') {
      this.compilePatterns(currentNode);
    }
  }

  public remove(routeId: string): void {
    const routeInfo = this.routeMap.get(routeId);
    if (!routeInfo) return;

    const { domain, path } = routeInfo;
    const pathSegments = this.normalizePath(path);

    const domainNode = this.root.get(domain);
    if (!domainNode) return;

    const nodes: { parent: RadixTreeNode | null; node: RadixTreeNode; segment: string }[] = [
      { parent: null, node: domainNode, segment: domain }
    ];

    let currentNode = domainNode;
    for (const segment of pathSegments) {
      let nextNode: RadixTreeNode | undefined;

      if (segment.startsWith(':')) {
        nextNode = currentNode.paramChild;
      } else if (segment === '*') {
        nextNode = currentNode.wildcardChild;
      } else {
        nextNode = currentNode.children.get(segment);
      }

      if (!nextNode) break;
      nodes.push({ parent: currentNode, node: nextNode, segment });
      currentNode = nextNode;
    }

    const routeIndex = currentNode.routes.findIndex(r => r.id === routeId);
    if (routeIndex >= 0) {
      currentNode.routes.splice(routeIndex, 1);
    }

    for (let i = nodes.length - 1; i >= 0; i--) {
      const { parent, node, segment } = nodes[i];
      if (
        node.routes.length === 0 &&
        node.children.size === 0 &&
        !node.paramChild &&
        !node.wildcardChild
      ) {
        if (parent) {
          if (segment.startsWith(':')) {
            parent.paramChild = undefined;
          } else if (segment === '*') {
            parent.wildcardChild = undefined;
          } else {
            parent.children.delete(segment);
          }
        } else {
          this.root.delete(segment);
        }
        this.nodeCount--;
      }
    }

    this.routeMap.delete(routeId);
  }

  public match(domain: string, path: string, headers: Record<string, string>): CachedRoute | null {
    const pathSegments = this.normalizePath(path);

    let matchedRoute: CachedRoute | null = null;

    matchedRoute = this.tryMatch(domain, pathSegments, headers);

    if (!matchedRoute && domain !== '*') {
      matchedRoute = this.tryMatch('*', pathSegments, headers);
    }

    return matchedRoute;
  }

  private tryMatch(domain: string, pathSegments: string[], headers: Record<string, string>): CachedRoute | null {
    const domainNode = this.root.get(domain);
    if (!domainNode) return null;

    const candidates: CachedRoute[] = [];
    this.collectCandidates(domainNode, pathSegments, 0, candidates);

    for (const route of candidates) {
      if (this.matchHeaders(route, headers)) {
        return route;
      }
    }

    return null;
  }

  private collectCandidates(
    node: RadixTreeNode,
    segments: string[],
    index: number,
    candidates: CachedRoute[]
  ): void {
    if (index === segments.length) {
      candidates.push(...node.routes);
      return;
    }

    if (node.wildcardChild) {
      candidates.push(...node.wildcardChild.routes);
    }

    const currentSegment = segments[index];

    const exactChild = node.children.get(currentSegment);
    if (exactChild) {
      this.collectCandidates(exactChild, segments, index + 1, candidates);
    }

    if (node.paramChild) {
      this.collectCandidates(node.paramChild, segments, index + 1, candidates);
    }
  }

  private matchHeaders(route: CachedRoute, headers: Record<string, string>): boolean {
    if (!route.headers || Object.keys(route.headers).length === 0) {
      return true;
    }

    for (const [key, value] of Object.entries(route.headers)) {
      const headerValue = headers[key.toLowerCase()];
      if (!headerValue || headerValue !== value) {
        return false;
      }
    }

    return true;
  }

  private createNode(segment: string, isParam: boolean, paramName?: string): RadixTreeNode {
    this.nodeCount++;
    return {
      segment,
      children: new Map(),
      routes: [],
      isParam,
      paramName,
    };
  }

  private compilePatterns(node: RadixTreeNode): void {
    if (node.isParam && node.paramName) {
      const pattern = new RegExp(`^${node.segment.replace(/:([a-zA-Z0-9_]+)/g, '([^/]+)')}$`);
      node.compiledPattern = pattern;
    }
  }

  private normalizePath(path: string): string[] {
    return path.split('/').filter(segment => segment.length > 0);
  }

  public getNodeCount(): number {
    return this.nodeCount;
  }

  public getRouteCount(): number {
    return this.routeMap.size;
  }

  public printTree(): void {
    console.log('Radix Tree Structure:');
    for (const [domain, node] of this.root) {
      console.log(`Domain: ${domain}`);
      this.printNode(node, '  ');
    }
  }

  private printNode(node: RadixTreeNode, indent: string): void {
    console.log(`${indent}Segment: ${node.segment}, Routes: ${node.routes.map(r => r.name).join(', ')}`);

    for (const [_, child] of node.children) {
      this.printNode(child, indent + '  ');
    }

    if (node.paramChild) {
      console.log(`${indent}Param: ${node.paramChild.segment}`);
      this.printNode(node.paramChild, indent + '  ');
    }

    if (node.wildcardChild) {
      console.log(`${indent}Wildcard: *`);
      this.printNode(node.wildcardChild, indent + '  ');
    }
  }
}
