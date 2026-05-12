const os = require('os');
const { sequelize } = require('../config/database');
const { client } = require('../config/redis');
const logger = require('../utils/logger');
const monitoringService = require('../services/monitoringService');
const { Op } = require('sequelize');

exports.healthCheck = async (req, res, next) => {
  const healthInfo = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    services: {
      database: { status: 'unknown', latency: null },
      redis: { status: 'unknown', latency: null }
    },
    system: {
      platform: os.platform(),
      arch: os.arch(),
      cpus: os.cpus().length,
      memory: {
        total: (os.totalmem() / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        free: (os.freemem() / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        used: ((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        usage: (((os.totalmem() - os.freemem()) / os.totalmem()) * 100).toFixed(2) + '%'
      },
      loadAverage: os.loadavg()
    },
    process: {
      pid: process.pid,
      memoryUsage: {
        rss: (process.memoryUsage().rss / 1024 / 1024).toFixed(2) + ' MB',
        heapTotal: (process.memoryUsage().heapTotal / 1024 / 1024).toFixed(2) + ' MB',
        heapUsed: (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2) + ' MB'
      },
      nodeVersion: process.versions.node,
      v8Version: process.versions.v8
    }
  };

  let isHealthy = true;

  const dbStart = Date.now();
  try {
    await sequelize.authenticate();
    healthInfo.services.database.status = 'healthy';
    healthInfo.services.database.latency = Date.now() - dbStart;
  } catch (error) {
    logger.error('Health check: Database connection failed', error);
    healthInfo.services.database.status = 'unhealthy';
    healthInfo.services.database.latency = Date.now() - dbStart;
    healthInfo.services.database.error = error.message;
    isHealthy = false;
  }

  const redisStart = Date.now();
  try {
    if (client && client.ping) {
      await client.ping();
      healthInfo.services.redis.status = 'healthy';
      healthInfo.services.redis.latency = Date.now() - redisStart;
    }
  } catch (error) {
    logger.error('Health check: Redis connection failed', error);
    healthInfo.services.redis.status = 'unhealthy';
    healthInfo.services.redis.latency = Date.now() - redisStart;
    healthInfo.services.redis.error = error.message;
    isHealthy = false;
  }

  healthInfo.status = isHealthy ? 'healthy' : 'degraded';

  const statusCode = isHealthy ? 200 : 503;
  
  res.status(statusCode).json({
    success: true,
    ...healthInfo
  });
};

exports.liveCheck = (req, res, next) => {
  res.status(200).json({
    success: true,
    status: 'live',
    timestamp: new Date().toISOString()
  });
};

exports.readyCheck = async (req, res, next) => {
  try {
    await Promise.all([
      sequelize.authenticate(),
      client && client.ping()
    ]);

    res.status(200).json({
      success: true,
      status: 'ready',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Ready check failed:', error);
    res.status(503).json({
      success: false,
      status: 'not ready',
      error: error.message
    });
  }
};

exports.getMetrics = (req, res, next) => {
  const metrics = monitoringService.getMetrics();

  res.status(200).json({
    success: true,
    data: {
      ...metrics,
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    }
  });
};

exports.resetMetrics = (req, res, next) => {
  monitoringService.resetMetrics();
  
  res.status(200).json({
    success: true,
    message: 'Metrics reset successfully'
  });
};

exports.getSystemInfo = async (req, res, next) => {
  try {
    const { Appointment, User, Doctor, Patient, Schedule } = require('../models');
    
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalDoctors,
      totalPatients,
      totalAppointments,
      todayAppointments,
      activeUsersToday,
      weeklyAppointments,
      monthlyAppointments
    ] = await Promise.all([
      User.count(),
      Doctor.count({ where: { isActive: true } }),
      Patient.count(),
      Appointment.count(),
      Appointment.count({
        where: {
          createdAt: { [Op.gte]: oneDayAgo }
        }
      }),
      Appointment.count({
        where: {
          createdAt: { [Op.gte]: oneDayAgo }
        },
        distinct: true,
        col: 'patientId'
      }),
      Appointment.count({
        where: {
          createdAt: { [Op.gte]: sevenDaysAgo }
        }
      }),
      Appointment.count({
        where: {
          createdAt: { [Op.gte]: thirtyDaysAgo }
        }
      })
    ]);

    res.status(200).json({
      success: true,
      data: {
        users: {
          total: totalUsers,
          activeToday: activeUsersToday
        },
        doctors: {
          total: totalDoctors
        },
        patients: {
          total: totalPatients
        },
        appointments: {
          total: totalAppointments,
          today: todayAppointments,
          last7Days: weeklyAppointments,
          last30Days: monthlyAppointments
        },
        system: {
          uptime: process.uptime(),
          timestamp: new Date().toISOString()
        }
      }
    });
  } catch (error) {
    logger.error('获取系统信息失败:', error);
    next(error);
  }
};
