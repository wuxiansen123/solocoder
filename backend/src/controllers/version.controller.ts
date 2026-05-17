import { Request, Response } from 'express';
import ApiVersion from '../models/ApiVersion';
import ApiDoc from '../models/ApiDoc';
import { VersionService } from '../services/VersionService';

export const createApiVersion = async (req: Request, res: Response) => {
  try {
    const version = await ApiVersion.create(req.body);
    res.status(201).json(version);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getApiVersions = async (req: Request, res: Response) => {
  try {
    const { routeId } = req.query;
    const where: any = {};
    if (routeId) where.routeId = routeId;

    const versions = await ApiVersion.findAll({
      where,
      order: [['createdAt', 'DESC']]
    });
    res.json(versions);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getApiVersionById = async (req: Request, res: Response) => {
  try {
    const version = await ApiVersion.findByPk(req.params.id);
    if (!version) {
      return res.status(404).json({ error: 'API version not found' });
    }
    res.json(version);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateApiVersion = async (req: Request, res: Response) => {
  try {
    const version = await ApiVersion.findByPk(req.params.id);
    if (!version) {
      return res.status(404).json({ error: 'API version not found' });
    }
    await version.update(req.body);
    res.json(version);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteApiVersion = async (req: Request, res: Response) => {
  try {
    const version = await ApiVersion.findByPk(req.params.id);
    if (!version) {
      return res.status(404).json({ error: 'API version not found' });
    }
    await version.destroy();
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const checkCompatibility = async (req: Request, res: Response) => {
  try {
    const { versionId1, versionId2 } = req.body;
    const result = await VersionService.checkCompatibility(versionId1, versionId2);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const syncOpenApiDocs = async (req: Request, res: Response) => {
  try {
    await VersionService.syncOpenApiDocs();
    res.json({ success: true, message: 'OpenAPI docs synced successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getApiDocs = async (req: Request, res: Response) => {
  try {
    const { routeId, versionId } = req.query;
    const where: any = {};
    if (routeId) where.routeId = routeId;
    if (versionId) where.versionId = versionId;

    const docs = await ApiDoc.findAll({ where });
    res.json(docs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const debugApi = async (req: Request, res: Response) => {
  try {
    const { method, path, headers, body, params, targetUrl } = req.body;

    const axios = require('axios');
    const response = await axios({
      method: method || 'GET',
      url: targetUrl + path,
      headers: headers || {},
      data: body,
      params: params || {},
      timeout: 10000
    });

    res.json({
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      body: response.data,
      duration: response.headers['x-response-time'] || 'unknown'
    });
  } catch (error: any) {
    res.status(error.response?.status || 500).json({
      error: error.message,
      response: error.response?.data
    });
  }
};
