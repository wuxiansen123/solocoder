import { Request, Response } from 'express';
import ApiVersion from '../models/ApiVersion';
import Route from '../models/Route';
import axios from 'axios';

export interface OpenApiDiff {
  type: 'breaking' | 'compatible';
  path: string;
  method?: string;
  field?: string;
  description: string;
}

export class VersionService {
  static async getRouteVersions(routeId: string): Promise<any[]> {
    return ApiVersion.findAll({
      where: { routeId },
      order: [['createdAt', 'DESC']]
    });
  }

  static async matchVersion(req: Request, route: any): Promise<{ version?: string; isDeprecated: boolean; isGone: boolean }> {
    if (!route.apiVersion) {
      return { isDeprecated: false, isGone: false };
    }

    let requestedVersion: string | undefined;

    if (route.versionStrategy?.type === 'header') {
      const headerName = route.versionStrategy.headerName || 'x-api-version';
      requestedVersion = req.headers[headerName.toLowerCase()] as string;
    } else {
      const versionMatch = req.path.match(/^\/v(\d+)/);
      if (versionMatch) {
        requestedVersion = `v${versionMatch[1]}`;
      }
    }

    const versions = await ApiVersion.findAll({
      where: { routeId: route.id },
      order: [['version', 'DESC']]
    });

    let matchedVersion = requestedVersion || versions[0]?.version;

    if (route.deprecatedAt && new Date(route.deprecatedAt) <= new Date()) {
      return { version: matchedVersion, isDeprecated: true, isGone: true };
    }

    const versionInfo = versions.find(v => v.version === matchedVersion);
    const isDeprecated = versionInfo?.deprecationDate 
      ? new Date(versionInfo.deprecationDate) <= new Date() 
      : false;

    return { version: matchedVersion, isDeprecated, isGone: false };
  }

  static applyDeprecatedHeaders(res: Response, version?: string): void {
    res.setHeader('X-API-Deprecated', 'true');
    if (version) {
      res.setHeader('X-API-Version', version);
      res.setHeader('Warning', `299 - "API version ${version} is deprecated"`);
    }
  }

  static async checkCompatibility(versionId1: string, versionId2: string): Promise<{
    isCompatible: boolean;
    diffs: OpenApiDiff[];
  }> {
    const [v1, v2] = await Promise.all([
      ApiVersion.findByPk(versionId1),
      ApiVersion.findByPk(versionId2)
    ]);

    if (!v1 || !v2 || !v1.openApiUrl || !v2.openApiUrl) {
      throw new Error('Version not found or missing OpenAPI URL');
    }

    const [openapi1, openapi2] = await Promise.all([
      this.fetchOpenApi(v1.openApiUrl),
      this.fetchOpenApi(v2.openApiUrl)
    ]);

    const diffs = this.compareOpenApi(openapi1, openapi2);
    const isCompatible = !diffs.some(d => d.type === 'breaking');

    await v2.update({
      compatibilityStatus: isCompatible ? 'compatible' : 'breaking'
    });

    return { isCompatible, diffs };
  }

  private static async fetchOpenApi(url: string): Promise<any> {
    const response = await axios.get(url, { timeout: 10000 });
    return response.data;
  }

  private static compareOpenApi(oldApi: any, newApi: any): OpenApiDiff[] {
    const diffs: OpenApiDiff[] = [];

    if (!oldApi.paths || !newApi.paths) {
      return diffs;
    }

    for (const [path, pathItem] of Object.entries(oldApi.paths) as [string, any][]) {
      const newPathItem = newApi.paths[path];

      if (!newPathItem) {
        diffs.push({
          type: 'breaking',
          path,
          description: `Endpoint ${path} removed`
        });
        continue;
      }

      for (const method of Object.keys(pathItem)) {
        if (!newPathItem[method]) {
          diffs.push({
            type: 'breaking',
            path,
            method,
            description: `${method.toUpperCase()} ${path} method removed`
          });
          continue;
        }

        diffs.push(...this.compareParameters(
          path,
          method,
          pathItem[method]?.parameters,
          newPathItem[method]?.parameters
        ));

        diffs.push(...this.compareSchema(
          path,
          method,
          'request',
          pathItem[method]?.requestBody,
          newPathItem[method]?.requestBody
        ));

        diffs.push(...this.compareResponseSchema(
          path,
          method,
          pathItem[method]?.responses,
          newPathItem[method]?.responses
        ));
      }
    }

    for (const path of Object.keys(newApi.paths)) {
      if (!oldApi.paths[path]) {
        diffs.push({
          type: 'compatible',
          path,
          description: `New endpoint ${path} added`
        });
      }
    }

    return diffs;
  }

  private static compareParameters(
    path: string,
    method: string,
    oldParams: any[],
    newParams: any[]
  ): OpenApiDiff[] {
    const diffs: OpenApiDiff[] = [];
    const oldParamMap = new Map((oldParams || []).map(p => [`${p.in}:${p.name}`, p]));
    const newParamMap = new Map((newParams || []).map(p => [`${p.in}:${p.name}`, p]));

    for (const [key, param] of oldParamMap) {
      if (!newParamMap.has(key)) {
        diffs.push({
          type: param.required ? 'breaking' : 'compatible',
          path,
          method,
          field: key,
          description: `Parameter ${param.name} (${param.in}) ${param.required ? '(required) ' : ''}removed`
        });
      }
    }

    return diffs;
  }

  private static compareSchema(
    path: string,
    method: string,
    location: string,
    oldSchema: any,
    newSchema: any
  ): OpenApiDiff[] {
    const diffs: OpenApiDiff[] = [];

    if (!oldSchema && !newSchema) return [];
    if (!oldSchema && newSchema) {
      diffs.push({
        type: 'compatible',
        path,
        method,
        description: `New ${location} body added`
      });
      return diffs;
    }
    if (oldSchema && !newSchema) {
      diffs.push({
        type: 'breaking',
        path,
        method,
        description: `${location} body removed`
      });
      return diffs;
    }

    return diffs;
  }

  private static compareResponseSchema(
    path: string,
    method: string,
    oldResponses: any,
    newResponses: any
  ): OpenApiDiff[] {
    const diffs: OpenApiDiff[] = [];

    if (!oldResponses || !newResponses) return [];

    for (const statusCode of Object.keys(oldResponses)) {
      if (!newResponses[statusCode]) {
        diffs.push({
          type: 'breaking',
          path,
          method,
          description: `Response status ${statusCode} removed`
        });
      }
    }

    return diffs;
  }

  static async syncOpenApiDocs(): Promise<void> {
    const versions = await ApiVersion.findAll({
      where: { openApiUrl: { [Symbol.for('ne')]: null } }
    });

    for (const version of versions) {
      try {
        const openapi = await this.fetchOpenApi(version.openApiUrl!);
        await this.saveApiDoc(version.routeId, version.id, openapi);
      } catch (error) {
        console.error(`Failed to sync OpenAPI for version ${version.id}:`, error);
      }
    }
  }

  private static async saveApiDoc(routeId: string, versionId: string, openapi: any): Promise<void> {
    const ApiDoc = (await import('../models/ApiDoc')).default;
    
    await ApiDoc.upsert({
      routeId,
      versionId,
      openapi,
      lastSyncedAt: new Date()
    });
  }
}
