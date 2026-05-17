import { Request, Response } from 'express';
import RegistryConfig from '../models/RegistryConfig';
import ServiceInstance from '../models/ServiceInstance';
import { ServiceDiscovery } from '../services/ServiceDiscovery';

export const createRegistryConfig = async (req: Request, res: Response) => {
  try {
    const config = await RegistryConfig.create(req.body);
    await ServiceDiscovery.syncAllRegistries();
    res.status(201).json(config);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getAllRegistryConfigs = async (req: Request, res: Response) => {
  try {
    const { type } = req.query;
    const where: any = {};
    if (type) where.type = type;

    const configs = await RegistryConfig.findAll({ where });
    res.json(configs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getRegistryConfigById = async (req: Request, res: Response) => {
  try {
    const config = await RegistryConfig.findByPk(req.params.id);
    if (!config) {
      return res.status(404).json({ error: 'Registry config not found' });
    }
    res.json(config);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateRegistryConfig = async (req: Request, res: Response) => {
  try {
    const config = await RegistryConfig.findByPk(req.params.id);
    if (!config) {
      return res.status(404).json({ error: 'Registry config not found' });
    }
    await config.update(req.body);
    await ServiceDiscovery.syncAllRegistries();
    res.json(config);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteRegistryConfig = async (req: Request, res: Response) => {
  try {
    const config = await RegistryConfig.findByPk(req.params.id);
    if (!config) {
      return res.status(404).json({ error: 'Registry config not found' });
    }
    await config.destroy();
    await ServiceDiscovery.syncAllRegistries();
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const syncAllRegistries = async (req: Request, res: Response) => {
  try {
    await ServiceDiscovery.syncAllRegistries();
    res.json({ success: true, message: 'All registries synced successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getServiceInstances = async (req: Request, res: Response) => {
  try {
    const { serviceName, healthy } = req.query;
    const where: any = {};
    if (serviceName) where.serviceName = serviceName;
    if (healthy !== undefined) where.healthy = healthy === 'true';

    const instances = await ServiceInstance.findAll({ where });
    res.json(instances);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getServiceNames = async (req: Request, res: Response) => {
  try {
    const instances = await ServiceInstance.findAll({
      attributes: ['serviceName'],
      group: ['serviceName']
    });
    const serviceNames = instances.map(i => i.serviceName);
    res.json(serviceNames);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
