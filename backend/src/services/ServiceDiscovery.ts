import axios from 'axios';
import RegistryConfig from '../models/RegistryConfig';
import ServiceInstance from '../models/ServiceInstance';
import { Op } from 'sequelize';

export interface ServiceEndpoint {
  host: string;
  port: number;
  metadata?: Record<string, any>;
  healthy: boolean;
}

export class ServiceDiscovery {
  private static instanceCache = new Map<string, { instances: ServiceEndpoint[]; timestamp: number }>();
  private static readonly CACHE_TTL = 30000;

  static async syncAllRegistries(): Promise<void> {
    const registries = await RegistryConfig.findAll({
      where: { enabled: true }
    });

    for (const registry of registries) {
      try {
        await this.syncRegistry(registry);
      } catch (error) {
        console.error(`Failed to sync registry ${registry.name}:`, error);
      }
    }
  }

  private static async syncRegistry(registry: RegistryConfig): Promise<void> {
    let instances: any[] = [];

    switch (registry.type) {
      case 'consul':
        instances = await this.fetchConsulServices(registry);
        break;
      case 'nacos':
        instances = await this.fetchNacosServices(registry);
        break;
      case 'eureka':
        instances = await this.fetchEurekaServices(registry);
        break;
      default:
        return;
    }

    const transaction = await RegistryConfig.sequelize!.transaction();

    try {
      await ServiceInstance.destroy({
        where: { registryId: registry.id },
        transaction
      });

      for (const instance of instances) {
        await ServiceInstance.create({
          registryId: registry.id,
          serviceName: instance.serviceName,
          instanceId: instance.instanceId,
          host: instance.host,
          port: instance.port,
          metadata: instance.metadata,
          healthy: instance.healthy,
          lastHeartbeat: new Date()
        }, { transaction });
      }

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  private static async fetchConsulServices(registry: RegistryConfig): Promise<any[]> {
    const endpoint = registry.endpoints[0];
    const url = `http://${endpoint}/v1/agent/services`;

    const headers: any = {};
    if (registry.auth.enabled && registry.auth.token) {
      headers['X-Consul-Token'] = registry.auth.token;
    }

    const response = await axios.get(url, { headers, timeout: 5000 });
    const services = Object.values(response.data);

    return services.map((service: any) => ({
      serviceName: service.Service,
      instanceId: service.ID,
      host: service.Address || service.Address,
      port: service.Port,
      metadata: service.Meta,
      healthy: true
    }));
  }

  private static async fetchNacosServices(registry: RegistryConfig): Promise<any[]> {
    const endpoint = registry.endpoints[0];
    const namespace = registry.namespace || 'public';
    const url = `http://${endpoint}/nacos/v1/ns/instance/list`;

    const response = await axios.get(url, {
      params: { namespaceId: namespace },
      timeout: 5000
    });

    return response.data.hosts.map((host: any) => ({
      serviceName: response.data.name,
      instanceId: host.instanceId || `${host.ip}:${host.port}`,
      host: host.ip,
      port: host.port,
      metadata: host.metadata,
      healthy: host.healthy
    }));
  }

  private static async fetchEurekaServices(registry: RegistryConfig): Promise<any[]> {
    const endpoint = registry.endpoints[0];
    const url = `http://${endpoint}/eureka/apps`;

    const auth: any = {};
    if (registry.auth.enabled && registry.auth.username) {
      auth.auth = {
        username: registry.auth.username,
        password: registry.auth.password || ''
      };
    }

    const response = await axios.get(url, {
      ...auth,
      headers: { 'Accept': 'application/json' },
      timeout: 5000
    });

    const applications = response.data.applications?.application || [];
    const instances: any[] = [];

    for (const app of applications) {
      const appInstances = app.instance || [];
      for (const instance of Array.isArray(appInstances) ? appInstances : [appInstances]) {
        instances.push({
          serviceName: app.name,
          instanceId: instance.instanceId,
          host: instance.ipAddr,
          port: instance.port?.$,
          metadata: instance.metadata,
          healthy: instance.status === 'UP'
        });
      }
    }

    return instances;
  }

  static async getServiceInstances(serviceName: string): Promise<ServiceEndpoint[]> {
    const cacheKey = serviceName.toLowerCase();
    const cached = this.instanceCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.instances;
    }

    const instances = await ServiceInstance.findAll({
      where: {
        serviceName: { [Op.iLike]: serviceName },
        healthy: true
      }
    });

    const endpoints = instances.map(i => ({
      host: i.host,
      port: i.port,
      metadata: i.metadata,
      healthy: i.healthy
    }));

    this.instanceCache.set(cacheKey, {
      instances: endpoints,
      timestamp: Date.now()
    });

    return endpoints;
  }

  static async resolveTargetUrl(targetUrl: string): Promise<string> {
    if (!targetUrl.startsWith('service://')) {
      return targetUrl;
    }

    const serviceName = targetUrl.substring('service://'.length);
    const instances = await this.getServiceInstances(serviceName);

    if (instances.length === 0) {
      throw new Error(`No healthy instances found for service: ${serviceName}`);
    }

    const instance = instances[Math.floor(Math.random() * instances.length)];
    return `http://${instance.host}:${instance.port}`;
  }

  static startSyncScheduler(): void {
    setInterval(() => {
      this.syncAllRegistries().catch(err => {
        console.error('Service discovery sync error:', err);
      });
    }, 30000);

    console.log('Service discovery sync scheduler started');
  }
}
