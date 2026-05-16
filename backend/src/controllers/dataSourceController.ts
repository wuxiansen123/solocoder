import { Request, Response } from 'express';
import DataSource from '../models/DataSource';
import { DataSourceTester } from '../services/DataSourceTester';
import healthCheckService from '../services/HealthCheckService';
import logger from '../utils/logger';

export const createDataSource = async (req: Request, res: Response) => {
  try {
    const { name, type, connectionConfig, poolParams } = req.body;
    const dataSource = await DataSource.create({
      name,
      type,
      connectionConfig,
      poolParams,
    });
    res.status(201).json({
      code: 0,
      data: dataSource,
      message: 'Data source created successfully',
    });
  } catch (error: any) {
    logger.error('Create data source error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getDataSources = async (req: Request, res: Response) => {
  try {
    const { type, status, page = 1, pageSize = 20 } = req.query;
    const where: any = {};
    if (type) where.type = type;
    if (status) where.status = status;

    const { count, rows } = await DataSource.findAndCountAll({
      where,
      offset: (Number(page) - 1) * Number(pageSize),
      limit: Number(pageSize),
      order: [['createdAt', 'DESC']],
    });

    res.json({
      code: 0,
      data: {
        list: rows,
        total: count,
        page: Number(page),
        pageSize: Number(pageSize),
      },
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get data sources error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const getDataSource = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const dataSource = await DataSource.findByPk(id);
    if (!dataSource) {
      return res.status(404).json({
        code: -1,
        message: 'Data source not found',
      });
    }
    res.json({
      code: 0,
      data: dataSource,
      message: 'success',
    });
  } catch (error: any) {
    logger.error('Get data source error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const updateDataSource = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, type, connectionConfig, poolParams } = req.body;
    const dataSource = await DataSource.findByPk(id);
    if (!dataSource) {
      return res.status(404).json({
        code: -1,
        message: 'Data source not found',
      });
    }
    await dataSource.update({
      name,
      type,
      connectionConfig,
      poolParams,
      status: 'disconnected',
    });
    res.json({
      code: 0,
      data: dataSource,
      message: 'Data source updated successfully',
    });
  } catch (error: any) {
    logger.error('Update data source error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const deleteDataSource = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const dataSource = await DataSource.findByPk(id);
    if (!dataSource) {
      return res.status(404).json({
        code: -1,
        message: 'Data source not found',
      });
    }
    await dataSource.destroy();
    res.json({
      code: 0,
      message: 'Data source deleted successfully',
    });
  } catch (error: any) {
    logger.error('Delete data source error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const testDataSource = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const dataSource = await DataSource.findByPk(id);
    if (!dataSource) {
      return res.status(404).json({
        code: -1,
        message: 'Data source not found',
      });
    }

    const decryptedConfig = dataSource.getDecryptedConfig();
    const result = await DataSourceTester.test(dataSource.type, decryptedConfig);

    await dataSource.update({
      status: result.success ? 'connected' : 'error',
      lastCheckTime: new Date(),
    });

    res.json({
      code: result.success ? 0 : -1,
      data: {
        success: result.success,
      },
      message: result.message,
    });
  } catch (error: any) {
    logger.error('Test data source error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};

export const triggerHealthCheck = async (req: Request, res: Response) => {
  try {
    await healthCheckService.checkAllDataSources();
    res.json({
      code: 0,
      message: 'Health check triggered successfully',
    });
  } catch (error: any) {
    logger.error('Trigger health check error:', error);
    res.status(500).json({
      code: -1,
      message: error.message,
    });
  }
};
