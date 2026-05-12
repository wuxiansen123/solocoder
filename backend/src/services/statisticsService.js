const logger = require('../utils/logger');
const { Op, fn, col, literal } = require('sequelize');
const moment = require('moment');
const { client } = require('../config/redis');
const {
  Appointment, Schedule, User, Department, Doctor, Patient,
  StatisticsDailyAppointment, StatisticsDepartmentAppointment,
  StatisticsDoctorAppointment, StatisticsTimeSlot, StatisticsUserActivity,
  ReportGenerationLog
} = require('../models');
const config = require('../config');

const CACHE_TTL = 3600;

class StatisticsService {
  async getCacheKey(prefix, params) {
    const sortedParams = Object.keys(params)
      .sort()
      .map(k => `${k}=${params[k]}`)
      .join('&');
    return `stats:${prefix}:${sortedParams}`;
  }

  async getFromCache(key) {
    try {
      const data = await client.get(key);
      if (data) {
        return JSON.parse(data);
      }
    } catch (error) {
      logger.warn('Redis缓存读取失败:', error.message);
    }
    return null;
  }

  async setCache(key, data) {
    try {
      await client.setEx(key, CACHE_TTL, JSON.stringify(data));
    } catch (error) {
      logger.warn('Redis缓存写入失败:', error.message);
    }
  }

  async invalidateCache(prefix) {
    try {
      const keys = await client.keys(`stats:${prefix}:*`);
      if (keys.length > 0) {
        await client.del(keys);
      }
    } catch (error) {
      logger.warn('Redis缓存清除失败:', error.message);
    }
  }

  async getDailyAppointmentStats(startDate, endDate, groupBy = 'date') {
    const cacheKey = this.getCacheKey('daily', { startDate, endDate, groupBy });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().subtract(7, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    let stats;
    
    if (groupBy === 'date') {
      stats = await this.queryDailyStats(start, end);
    } else if (groupBy === 'week') {
      stats = await this.queryWeeklyStats(start, end);
    } else if (groupBy === 'month') {
      stats = await this.queryMonthlyStats(start, end);
    } else {
      stats = await this.queryDailyStats(start, end);
    }

    await this.setCache(cacheKey, stats);
    return stats;
  }

  async queryDailyStats(start, end) {
    const stats = await StatisticsDailyAppointment.findAll({
      where: {
        statDate: { [Op.between]: [start, end] }
      },
      order: [['statDate', 'ASC']]
    });

    if (stats.length === 0) {
      return await this.queryDailyStatsFromAppointments(start, end);
    }

    return stats.map(s => ({
      date: s.statDate,
      total: s.totalCount,
      pending: s.pendingCount,
      confirmed: s.confirmedCount,
      cancelled: s.cancelledCount,
      completed: s.completedCount,
      noShow: s.noShowCount,
      online: s.onlineCount,
      offline: s.offlineCount,
      app: s.appCount,
      miniprogram: s.miniprogramCount,
      web: s.webCount,
      phone: s.phoneCount,
      walkin: s.walkinCount
    }));
  }

  async queryDailyStatsFromAppointments(start, end) {
    const stats = await Appointment.findAll({
      attributes: [
        [fn('DATE', col('appointmentDate')), 'date'],
        [fn('COUNT', col('id')), 'total'],
        [literal(`SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END)`), 'pending'],
        [literal(`SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END)`), 'confirmed'],
        [literal(`SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)`), 'cancelled'],
        [literal(`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`), 'completed'],
        [literal(`SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END)`), 'noShow'],
        [literal(`SUM(CASE WHEN source = 'online' THEN 1 ELSE 0 END)`), 'online'],
        [literal(`SUM(CASE WHEN source = 'offline' THEN 1 ELSE 0 END)`), 'offline'],
        [literal(`SUM(CASE WHEN channel = 'app' THEN 1 ELSE 0 END)`), 'app'],
        [literal(`SUM(CASE WHEN channel = 'miniprogram' THEN 1 ELSE 0 END)`), 'miniprogram'],
        [literal(`SUM(CASE WHEN channel = 'web' THEN 1 ELSE 0 END)`), 'web'],
        [literal(`SUM(CASE WHEN channel = 'phone' THEN 1 ELSE 0 END)`), 'phone'],
        [literal(`SUM(CASE WHEN channel = 'walkin' THEN 1 ELSE 0 END)`), 'walkin']
      ],
      where: {
        appointmentDate: { [Op.between]: [start, end] }
      },
      group: [fn('DATE', col('appointmentDate'))],
      order: [[fn('DATE', col('appointmentDate')), 'ASC']]
    });

    return stats.map(s => s.dataValues);
  }

  async queryWeeklyStats(start, end) {
    const stats = await StatisticsDailyAppointment.findAll({
      attributes: [
        [fn('YEARWEEK', col('statDate'), 1), 'week'],
        [fn('MIN', col('statDate')), 'weekStart'],
        [fn('MAX', col('statDate')), 'weekEnd'],
        [fn('SUM', col('totalCount')), 'total'],
        [fn('SUM', col('pendingCount')), 'pending'],
        [fn('SUM', col('confirmedCount')), 'confirmed'],
        [fn('SUM', col('cancelledCount')), 'cancelled'],
        [fn('SUM', col('completedCount')), 'completed'],
        [fn('SUM', col('noShowCount')), 'noShow']
      ],
      where: {
        statDate: { [Op.between]: [start, end] }
      },
      group: [fn('YEARWEEK', col('statDate'), 1)],
      order: [[fn('YEARWEEK', col('statDate'), 1), 'ASC']]
    });

    return stats.map(s => ({
      week: s.getDataValue('week'),
      weekStart: s.getDataValue('weekStart'),
      weekEnd: s.getDataValue('weekEnd'),
      total: parseInt(s.getDataValue('total')) || 0,
      pending: parseInt(s.getDataValue('pending')) || 0,
      confirmed: parseInt(s.getDataValue('confirmed')) || 0,
      cancelled: parseInt(s.getDataValue('cancelled')) || 0,
      completed: parseInt(s.getDataValue('completed')) || 0,
      noShow: parseInt(s.getDataValue('noShow')) || 0
    }));
  }

  async queryMonthlyStats(start, end) {
    const stats = await StatisticsDailyAppointment.findAll({
      attributes: [
        [fn('DATE_FORMAT', col('statDate'), '%Y-%m'), 'month'],
        [fn('MIN', col('statDate')), 'monthStart'],
        [fn('MAX', col('statDate')), 'monthEnd'],
        [fn('SUM', col('totalCount')), 'total'],
        [fn('SUM', col('pendingCount')), 'pending'],
        [fn('SUM', col('confirmedCount')), 'confirmed'],
        [fn('SUM', col('cancelledCount')), 'cancelled'],
        [fn('SUM', col('completedCount')), 'completed'],
        [fn('SUM', col('noShowCount')), 'noShow']
      ],
      where: {
        statDate: { [Op.between]: [start, end] }
      },
      group: [fn('DATE_FORMAT', col('statDate'), '%Y-%m')],
      order: [[fn('DATE_FORMAT', col('statDate'), '%Y-%m'), 'ASC']]
    });

    return stats.map(s => ({
      month: s.getDataValue('month'),
      monthStart: s.getDataValue('monthStart'),
      monthEnd: s.getDataValue('monthEnd'),
      total: parseInt(s.getDataValue('total')) || 0,
      pending: parseInt(s.getDataValue('pending')) || 0,
      confirmed: parseInt(s.getDataValue('confirmed')) || 0,
      cancelled: parseInt(s.getDataValue('cancelled')) || 0,
      completed: parseInt(s.getDataValue('completed')) || 0,
      noShow: parseInt(s.getDataValue('noShow')) || 0
    }));
  }

  async getSourceAnalysis(startDate, endDate) {
    const cacheKey = this.getCacheKey('source', { startDate, endDate });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().startOf('month').format('YYYY-MM-DD');
    const end = endDate || moment().endOf('month').format('YYYY-MM-DD');

    const stats = await Appointment.findAll({
      attributes: [
        'source',
        [fn('COUNT', col('id')), 'count'],
        [fn('COUNT', fn('DISTINCT', col('patientId'))), 'uniquePatients']
      ],
      where: {
        appointmentDate: { [Op.between]: [start, end] },
        source: { [Op.not]: null }
      },
      group: ['source']
    });

    const result = {
      online: 0,
      offline: 0,
      breakdown: []
    };

    let total = 0;
    stats.forEach(s => {
      const count = s.getDataValue('count');
      total += count;
      if (s.source === 'online') result.online = count;
      if (s.source === 'offline') result.offline = count;
      result.breakdown.push({
        source: s.source,
        count,
        uniquePatients: s.getDataValue('uniquePatients'),
        percentage: 0
      });
    });

    result.breakdown.forEach(item => {
      item.percentage = total > 0 ? ((item.count / total) * 100).toFixed(2) : '0.00';
    });

    await this.setCache(cacheKey, result);
    return result;
  }

  async getChannelAnalysis(startDate, endDate) {
    const cacheKey = this.getCacheKey('channel', { startDate, endDate });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().startOf('month').format('YYYY-MM-DD');
    const end = endDate || moment().endOf('month').format('YYYY-MM-DD');

    const stats = await Appointment.findAll({
      attributes: [
        'channel',
        [fn('COUNT', col('id')), 'count'],
        [literal(`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`), 'completed'],
        [literal(`SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)`), 'cancelled']
      ],
      where: {
        appointmentDate: { [Op.between]: [start, end] },
        channel: { [Op.not]: null }
      },
      group: ['channel']
    });

    let total = 0;
    const result = {
      breakdown: stats.map(s => {
        const count = s.getDataValue('count');
        total += count;
        return {
          channel: s.channel,
          count,
          completed: s.getDataValue('completed'),
          cancelled: s.getDataValue('cancelled'),
          percentage: 0
        };
      })
    };

    result.breakdown.forEach(item => {
      item.percentage = total > 0 ? ((item.count / total) * 100).toFixed(2) : '0.00';
    });

    result.total = total;

    await this.setCache(cacheKey, result);
    return result;
  }

  async getDepartmentAppointmentStats(startDate, endDate) {
    const cacheKey = this.getCacheKey('department', { startDate, endDate });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().startOf('month').format('YYYY-MM-DD');
    const end = endDate || moment().endOf('month').format('YYYY-MM-DD');

    const stats = await StatisticsDepartmentAppointment.findAll({
      where: {
        statDate: { [Op.between]: [start, end] }
      },
      order: [['totalCount', 'DESC']]
    });

    const deptMap = new Map();
    stats.forEach(s => {
      const existing = deptMap.get(s.departmentId) || {
        departmentId: s.departmentId,
        departmentName: s.departmentName,
        total: 0,
        pending: 0,
        confirmed: 0,
        cancelled: 0,
        completed: 0
      };
      existing.total += s.totalCount;
      existing.pending += s.pendingCount;
      existing.confirmed += s.confirmedCount;
      existing.cancelled += s.cancelledCount;
      existing.completed += s.completedCount;
      deptMap.set(s.departmentId, existing);
    });

    const result = Array.from(deptMap.values()).sort((a, b) => b.total - a.total);

    await this.setCache(cacheKey, result);
    return result;
  }

  async getDoctorWorkloadStats(startDate, endDate, doctorId = null, limit = 10) {
    const cacheKey = this.getCacheKey('doctor', { startDate, endDate, doctorId, limit });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().startOf('month').format('YYYY-MM-DD');
    const end = endDate || moment().endOf('month').format('YYYY-MM-DD');

    const where = {
      statDate: { [Op.between]: [start, end] }
    };
    if (doctorId) {
      where.doctorId = doctorId;
    }

    const stats = await StatisticsDoctorAppointment.findAll({
      where,
      order: [['totalCount', 'DESC']]
    });

    const doctorMap = new Map();
    stats.forEach(s => {
      const existing = doctorMap.get(s.doctorId) || {
        doctorId: s.doctorId,
        doctorName: s.doctorName,
        departmentId: s.departmentId,
        departmentName: s.departmentName,
        total: 0,
        pending: 0,
        confirmed: 0,
        cancelled: 0,
        completed: 0,
        workHours: 0
      };
      existing.total += s.totalCount;
      existing.pending += s.pendingCount;
      existing.confirmed += s.confirmedCount;
      existing.cancelled += s.cancelledCount;
      existing.completed += s.completedCount;
      existing.workHours = parseFloat(existing.workHours) + parseFloat(s.workHours || 0);
      doctorMap.set(s.doctorId, existing);
    });

    const result = Array.from(doctorMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);

    await this.setCache(cacheKey, result);
    return result;
  }

  async getTimeSlotDistribution(startDate, endDate) {
    const cacheKey = this.getCacheKey('timeslot', { startDate, endDate });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().startOf('month').format('YYYY-MM-DD');
    const end = endDate || moment().endOf('month').format('YYYY-MM-DD');

    const stats = await StatisticsTimeSlot.findAll({
      attributes: [
        'hour',
        [fn('SUM', col('count')), 'count']
      ],
      where: {
        statDate: { [Op.between]: [start, end] }
      },
      group: ['hour'],
      order: [['hour', 'ASC']]
    });

    const result = [];
    const statMap = new Map(stats.map(s => [s.hour, parseInt(s.getDataValue('count')) || 0]));
    
    for (let hour = 0; hour < 24; hour++) {
      result.push({
        hour,
        hourLabel: `${hour.toString().padStart(2, '0')}:00`,
        count: statMap.get(hour) || 0
      });
    }

    await this.setCache(cacheKey, result);
    return result;
  }

  async getUserRegistrationStats(startDate, endDate, groupBy = 'date') {
    const cacheKey = this.getCacheKey('user_reg', { startDate, endDate, groupBy });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().subtract(30, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    let stats;

    if (groupBy === 'date') {
      stats = await StatisticsUserActivity.findAll({
        where: {
          statDate: { [Op.between]: [start, end] }
        },
        order: [['statDate', 'ASC']]
      });

      if (stats.length === 0) {
        return await this.queryUserRegistrationFromUsers(start, end);
      }

      stats = stats.map(s => ({
        date: s.statDate,
        newUsers: s.newUsers,
        newPatients: s.newPatients,
        newDoctors: s.newDoctors,
        activeUsers: s.activeUsers,
        activePatients: s.activePatients,
        retention1d: s.retention1d,
        retention7d: s.retention7d,
        retention30d: s.retention30d
      }));
    } else if (groupBy === 'week') {
      stats = await StatisticsUserActivity.findAll({
        attributes: [
          [fn('YEARWEEK', col('statDate'), 1), 'week'],
          [fn('MIN', col('statDate')), 'weekStart'],
          [fn('SUM', col('newUsers')), 'newUsers'],
          [fn('SUM', col('newPatients')), 'newPatients'],
          [fn('SUM', col('newDoctors')), 'newDoctors']
        ],
        where: {
          statDate: { [Op.between]: [start, end] }
        },
        group: [fn('YEARWEEK', col('statDate'), 1)],
        order: [[fn('YEARWEEK', col('statDate'), 1), 'ASC']]
      });

      stats = stats.map(s => ({
        week: s.getDataValue('week'),
        weekStart: s.getDataValue('weekStart'),
        newUsers: parseInt(s.getDataValue('newUsers')) || 0,
        newPatients: parseInt(s.getDataValue('newPatients')) || 0,
        newDoctors: parseInt(s.getDataValue('newDoctors')) || 0
      }));
    }

    await this.setCache(cacheKey, stats);
    return stats;
  }

  async queryUserRegistrationFromUsers(start, end) {
    const stats = await User.findAll({
      attributes: [
        [fn('DATE', col('createdAt')), 'date'],
        [fn('COUNT', col('id')), 'newUsers'],
        [literal(`SUM(CASE WHEN role = 'patient' THEN 1 ELSE 0 END)`), 'newPatients'],
        [literal(`SUM(CASE WHEN role = 'doctor' THEN 1 ELSE 0 END)`), 'newDoctors']
      ],
      where: {
        createdAt: {
          [Op.between]: [new Date(start), new Date(end + ' 23:59:59')]
        }
      },
      group: [fn('DATE', col('createdAt'))],
      order: [[fn('DATE', col('createdAt')), 'ASC']]
    });

    return stats.map(s => ({
      date: s.getDataValue('date'),
      newUsers: s.getDataValue('newUsers'),
      newPatients: s.getDataValue('newPatients'),
      newDoctors: s.getDataValue('newDoctors')
    }));
  }

  async getUserRetentionStats(startDate, endDate) {
    const cacheKey = this.getCacheKey('retention', { startDate, endDate });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().subtract(30, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const stats = await StatisticsUserActivity.findAll({
      attributes: [
        'statDate',
        'retention1d',
        'retention7d',
        'retention30d'
      ],
      where: {
        statDate: { [Op.between]: [start, end] },
        retention1d: { [Op.not]: null }
      },
      order: [['statDate', 'ASC']]
    });

    const result = stats.map(s => ({
      date: s.statDate,
      retention1d: s.retention1d,
      retention7d: s.retention7d,
      retention30d: s.retention30d
    }));

    await this.setCache(cacheKey, result);
    return result;
  }

  async getDailyVisitStats(startDate, endDate) {
    const cacheKey = this.getCacheKey('daily_visit', { startDate, endDate });
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const start = startDate || moment().subtract(7, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const stats = await Appointment.findAll({
      attributes: [
        [fn('DATE', col('appointmentDate')), 'date'],
        [literal(`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`), 'completed'],
        [literal(`SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END)`), 'noShow'],
        [literal(`SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END)`), 'confirmed']
      ],
      where: {
        appointmentDate: { [Op.between]: [start, end] }
      },
      group: [fn('DATE', col('appointmentDate'))],
      order: [[fn('DATE', col('appointmentDate')), 'ASC']]
    });

    const result = stats.map(s => ({
      date: s.getDataValue('date'),
      completed: s.getDataValue('completed'),
      noShow: s.getDataValue('noShow'),
      confirmed: s.getDataValue('confirmed'),
      total: s.getDataValue('completed') + s.getDataValue('noShow') + s.getDataValue('confirmed')
    }));

    await this.setCache(cacheKey, result);
    return result;
  }

  async getOverviewStats() {
    const cacheKey = 'stats:overview';
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    const today = moment().format('YYYY-MM-DD');
    const startOfMonth = moment().startOf('month').format('YYYY-MM-DD');
    const endOfMonth = moment().endOf('month').format('YYYY-MM-DD');

    const [
      todayAppointments,
      todayVisits,
      monthAppointments,
      totalPatients,
      totalDoctors,
      pendingAppointments
    ] = await Promise.all([
      Appointment.count({ where: { appointmentDate: today } }),
      Appointment.count({ where: { appointmentDate: today, status: { [Op.in]: ['completed', 'confirmed'] } } }),
      Appointment.count({ where: { appointmentDate: { [Op.between]: [startOfMonth, endOfMonth] } } }),
      Patient.count(),
      Doctor.count({ where: { isActive: true } }),
      Appointment.count({ where: { status: 'pending' } })
    ]);

    const result = {
      today: {
        appointments: todayAppointments,
        visits: todayVisits
      },
      month: {
        appointments: monthAppointments
      },
      overview: {
        totalPatients,
        totalDoctors,
        pendingAppointments
      }
    };

    await this.setCache(cacheKey, result);
    return result;
  }

  async generateDailyStatistics(date) {
    const targetDate = date || moment().subtract(1, 'days').format('YYYY-MM-DD');
    const nextDate = moment(targetDate).add(1, 'days').format('YYYY-MM-DD');

    logger.info(`[Statistics] 开始生成 ${targetDate} 的统计数据`);

    const dailyStats = await this.calculateDailyStats(targetDate, nextDate);
    const deptStats = await this.calculateDepartmentStats(targetDate, nextDate);
    const doctorStats = await this.calculateDoctorStats(targetDate, nextDate);
    const timeSlotStats = await this.calculateTimeSlotStats(targetDate, nextDate);
    const userStats = await this.calculateUserStats(targetDate);

    await this.invalidateCache('daily');
    await this.invalidateCache('department');
    await this.invalidateCache('doctor');
    await this.invalidateCache('timeslot');
    await this.invalidateCache('user_reg');

    logger.info(`[Statistics] ${targetDate} 统计数据生成完成`);

    return {
      daily: dailyStats,
      department: deptStats,
      doctor: doctorStats,
      timeSlot: timeSlotStats,
      user: userStats
    };
  }

  async calculateDailyStats(startDate, endDate) {
    const stats = await Appointment.findAll({
      attributes: [
        [fn('COUNT', col('id')), 'total'],
        [literal(`SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END)`), 'pending'],
        [literal(`SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END)`), 'confirmed'],
        [literal(`SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)`), 'cancelled'],
        [literal(`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`), 'completed'],
        [literal(`SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END)`), 'noShow'],
        [literal(`SUM(CASE WHEN source = 'online' THEN 1 ELSE 0 END)`), 'online'],
        [literal(`SUM(CASE WHEN source = 'offline' THEN 1 ELSE 0 END)`), 'offline'],
        [literal(`SUM(CASE WHEN channel = 'app' THEN 1 ELSE 0 END)`), 'app'],
        [literal(`SUM(CASE WHEN channel = 'miniprogram' THEN 1 ELSE 0 END)`), 'miniprogram'],
        [literal(`SUM(CASE WHEN channel = 'web' THEN 1 ELSE 0 END)`), 'web'],
        [literal(`SUM(CASE WHEN channel = 'phone' THEN 1 ELSE 0 END)`), 'phone'],
        [literal(`SUM(CASE WHEN channel = 'walkin' THEN 1 ELSE 0 END)`), 'walkin']
      ],
      where: {
        appointmentDate: startDate
      }
    });

    const s = stats[0]?.dataValues || {
      total: 0, pending: 0, confirmed: 0, cancelled: 0, completed: 0, noShow: 0,
      online: 0, offline: 0, app: 0, miniprogram: 0, web: 0, phone: 0, walkin: 0
    };

    const [record, created] = await StatisticsDailyAppointment.findOrCreate({
      where: { statDate: startDate },
      defaults: {
        statDate: startDate,
        totalCount: parseInt(s.total) || 0,
        pendingCount: parseInt(s.pending) || 0,
        confirmedCount: parseInt(s.confirmed) || 0,
        cancelledCount: parseInt(s.cancelled) || 0,
        completedCount: parseInt(s.completed) || 0,
        noShowCount: parseInt(s.noShow) || 0,
        onlineCount: parseInt(s.online) || 0,
        offlineCount: parseInt(s.offline) || 0,
        appCount: parseInt(s.app) || 0,
        miniprogramCount: parseInt(s.miniprogram) || 0,
        webCount: parseInt(s.web) || 0,
        phoneCount: parseInt(s.phone) || 0,
        walkinCount: parseInt(s.walkin) || 0
      }
    });

    if (!created) {
      await record.update({
        totalCount: parseInt(s.total) || 0,
        pendingCount: parseInt(s.pending) || 0,
        confirmedCount: parseInt(s.confirmed) || 0,
        cancelledCount: parseInt(s.cancelled) || 0,
        completedCount: parseInt(s.completed) || 0,
        noShowCount: parseInt(s.noShow) || 0,
        onlineCount: parseInt(s.online) || 0,
        offlineCount: parseInt(s.offline) || 0,
        appCount: parseInt(s.app) || 0,
        miniprogramCount: parseInt(s.miniprogram) || 0,
        webCount: parseInt(s.web) || 0,
        phoneCount: parseInt(s.phone) || 0,
        walkinCount: parseInt(s.walkin) || 0
      });
    }

    return { statDate: startDate, ...s };
  }

  async calculateDepartmentStats(startDate, endDate) {
    const stats = await Department.findAll({
      attributes: [
        'id',
        'name',
        [fn('COUNT', col('schedules->appointments.id')), 'total'],
        [literal(`SUM(CASE WHEN schedules->appointments.status = 'pending' THEN 1 ELSE 0 END)`), 'pending'],
        [literal(`SUM(CASE WHEN schedules->appointments.status = 'confirmed' THEN 1 ELSE 0 END)`), 'confirmed'],
        [literal(`SUM(CASE WHEN schedules->appointments.status = 'cancelled' THEN 1 ELSE 0 END)`), 'cancelled'],
        [literal(`SUM(CASE WHEN schedules->appointments.status = 'completed' THEN 1 ELSE 0 END)`), 'completed']
      ],
      include: [
        {
          model: Schedule,
          as: 'schedules',
          attributes: [],
          required: false,
          include: [
            {
              model: Appointment,
              as: 'appointments',
              attributes: [],
              required: false,
              where: {
                appointmentDate: startDate
              }
            }
          ]
        }
      ],
      where: { isActive: true },
      group: ['Department.id']
    });

    for (const dept of stats) {
      const total = parseInt(dept.getDataValue('total')) || 0;
      if (total === 0) continue;

      await StatisticsDepartmentAppointment.upsert({
        statDate: startDate,
        departmentId: dept.id,
        departmentName: dept.name,
        totalCount: total,
        pendingCount: parseInt(dept.getDataValue('pending')) || 0,
        confirmedCount: parseInt(dept.getDataValue('confirmed')) || 0,
        cancelledCount: parseInt(dept.getDataValue('cancelled')) || 0,
        completedCount: parseInt(dept.getDataValue('completed')) || 0
      });
    }

    return stats;
  }

  async calculateDoctorStats(startDate, endDate) {
    const stats = await Doctor.findAll({
      attributes: [
        'id',
        'title'
      ],
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['name']
        },
        {
          model: Department,
          as: 'department',
          attributes: ['name']
        },
        {
          model: Schedule,
          as: 'schedules',
          attributes: [],
          required: false,
          include: [
            {
              model: Appointment,
              as: 'appointments',
              attributes: [],
              required: false,
              where: {
                appointmentDate: startDate
              }
            }
          ]
        }
      ],
      where: { isActive: true },
      group: ['Doctor.id']
    });

    for (const doctor of stats) {
      const appointments = await Appointment.count({
        include: [
          {
            model: Schedule,
            as: 'schedule',
            where: { doctorId: doctor.id }
          }
        ],
        where: { appointmentDate: startDate }
      });

      if (appointments > 0) {
        await StatisticsDoctorAppointment.upsert({
          statDate: startDate,
          doctorId: doctor.id,
          doctorName: doctor.user?.name || '',
          departmentId: doctor.department?.id,
          departmentName: doctor.department?.name,
          totalCount: appointments,
          workHours: appointments * 0.25
        });
      }
    }

    return stats;
  }

  async calculateTimeSlotStats(startDate, endDate) {
    const stats = await Appointment.findAll({
      attributes: [
        [fn('HOUR', col('appointmentTime')), 'hour'],
        [fn('COUNT', col('id')), 'count']
      ],
      where: {
        appointmentDate: startDate,
        status: { [Op.ne]: 'cancelled' }
      },
      group: [fn('HOUR', col('appointmentTime'))]
    });

    for (const stat of stats) {
      await StatisticsTimeSlot.upsert({
        statDate: startDate,
        hour: stat.getDataValue('hour'),
        count: stat.getDataValue('count')
      });
    }

    return stats;
  }

  async calculateUserStats(date) {
    const startOfDay = moment(date).startOf('day').toDate();
    const endOfDay = moment(date).endOf('day').toDate();

    const newUsers = await User.count({
      where: {
        createdAt: { [Op.between]: [startOfDay, endOfDay] }
      }
    });

    const newPatients = await User.count({
      where: {
        role: 'patient',
        createdAt: { [Op.between]: [startOfDay, endOfDay] }
      }
    });

    const newDoctors = await User.count({
      where: {
        role: 'doctor',
        createdAt: { [Op.between]: [startOfDay, endOfDay] }
      }
    });

    const activePatients = await Appointment.count({
      attributes: [[fn('COUNT', fn('DISTINCT', col('patientId'))), 'count']],
      where: {
        appointmentDate: date
      }
    });

    await StatisticsUserActivity.upsert({
      statDate: date,
      newUsers,
      newPatients,
      newDoctors,
      activeUsers: activePatients,
      activePatients
    });

    return { date, newUsers, newPatients, newDoctors, activePatients };
  }
}

module.exports = new StatisticsService();
