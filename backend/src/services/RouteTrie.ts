import { RouteAttributes } from '../models/Route';

interface TrieNode {
  children: Map<string, TrieNode>;
  routes: RouteAttributes[];
}

export class RouteTrie {
  private root: TrieNode;

  constructor() {
    this.root = {
      children: new Map(),
      routes: []
    };
  }

  private splitPath(path: string): string[] {
    return path.split('/').filter(segment => segment.length > 0);
  }

  insert(route: RouteAttributes): void {
    const segments = this.splitPath(route.pathPrefix);
    let node = this.root;

    for (const segment of segments) {
      if (!node.children.has(segment)) {
        node.children.set(segment, {
          children: new Map(),
          routes: []
        });
      }
      node = node.children.get(segment)!;
    }

    node.routes.push(route);
    node.routes.sort((a, b) => b.priority - a.priority);
  }

  search(path: string, domain?: string): RouteAttributes | null {
    const segments = this.splitPath(path);
    let node = this.root;
    let bestMatch: RouteAttributes | null = null;
    let longestMatch = -1;

    this.searchRecursive(node, segments, 0, domain, (route => {
      const matchLength = this.splitPath(route.pathPrefix).length;
      if (matchLength > longestMatch) {
        longestMatch = matchLength;
        bestMatch = route;
      }
    });

    return bestMatch;
  }

  private searchRecursive(
    node: TrieNode,
    segments: string[],
    index: number,
    domain?: string,
    callback: (route: RouteAttributes) => void
  ): void {
    for (const route of node.routes) {
      if (route.enabled) {
        if (!domain || !route.domain || route.domain === domain) {
          callback(route);
        }
      }
    }

    if (index >= segments.length) {
      return;
    }

    const currentSegment = segments[index];

    if (node.children.has(currentSegment)) {
      this.searchRecursive(node.children.get(currentSegment)!, segments, index + 1, domain, callback);
    }

    if (node.children.has('*')) {
      this.searchRecursive(node.children.get('*')!, segments, index + 1, domain, callback);
    }
  }

  delete(route: RouteAttributes): void {
    const segments = this.splitPath(route.pathPrefix);
    this.deleteRecursive(this.root, segments, 0, route);
  }

  private deleteRecursive(
    node: TrieNode,
    segments: string[],
    index: number,
    route: RouteAttributes
  ): boolean {
    if (index === segments.length) {
      node.routes = node.routes.filter(r => r.id !== route.id);
      return node.routes.length === 0 && node.children.size === 0;
    }

    const segment = segments[index];
    const child = node.children.get(segment);
    if (!child) {
      return false;
    }

    const shouldDelete = this.deleteRecursive(child, segments, index + 1, route);
    if (shouldDelete) {
      node.children.delete(segment);
    }

    return node.routes.length === 0 && node.children.size === 0;
  }

  clear(): void {
    this.root = {
      children: new Map(),
      routes: []
    };
  }
}
