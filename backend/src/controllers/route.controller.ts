import { Request, Response } from 'express';
import Route from '../models/Route';
import { routeCacheService } from '../services/RouteCacheService';
import * as YAML from 'yaml';

export const createRoute = async (req: Request, res: Response) => {
  try {
    const route = await Route.create(req.body);
    await routeCacheService.addRoute(route.toJSON() as any);
    res.status(201).json(route);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getAllRoutes = async (req: Request, res: Response) => {
  try {
    const routes = await Route.findAll({
      order: [['priority', 'DESC']]
    });
    res.json(routes);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getRouteById = async (req: Request, res: Response) => {
  try {
    const route = await Route.findByPk(req.params.id);
    if (!route) {
      return res.status(404).json({ error: 'Route not found' });
    }
    res.json(route);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateRoute = async (req: Request, res: Response) => {
  try {
    const route = await Route.findByPk(req.params.id);
    if (!route) {
      return res.status(404).json({ error: 'Route not found' });
    }
    await route.update(req.body);
    await routeCacheService.updateRoute(route.toJSON() as any);
    res.json(route);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const patchRoute = async (req: Request, res: Response) => {
  try {
    const route = await Route.findByPk(req.params.id);
    if (!route) {
      return res.status(404).json({ error: 'Route not found' });
    }
    await route.update(req.body);
    await routeCacheService.updateRoute(route.toJSON() as any);
    res.json(route);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteRoute = async (req: Request, res: Response) => {
  try {
    const route = await Route.findByPk(req.params.id);
    if (!route) {
      return res.status(404).json({ error: 'Route not found' });
    }
    await route.destroy();
    await routeCacheService.deleteRoute(req.params.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const importRoutes = async (req: Request, res: Response) => {
  try {
    const format = req.query.format as string || 'json';
    let routesData: any[];

    if (format === 'yaml' || format === 'yml') {
      routesData = YAML.parse(req.body);
    } else {
      routesData = Array.isArray(req.body) ? req.body : [req.body];
    }

    const createdRoutes = await Route.bulkCreate(routesData);
    await routeCacheService.refreshCache(await Route.findAll().then(r => r.map(route => route.toJSON() as any)));
    
    res.status(201).json(createdRoutes);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const exportRoutes = async (req: Request, res: Response) => {
  try {
    const format = req.query.format as string || 'json';
    const routes = await Route.findAll();
    const routesData = routes.map(r => r.toJSON());

    if (format === 'yaml' || format === 'yml') {
      res.setHeader('Content-Type', 'text/yaml');
      res.setHeader('Content-Disposition', 'attachment; filename=routes.yaml');
      res.send(YAML.stringify(routesData));
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename=routes.json');
      res.json(routesData);
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
