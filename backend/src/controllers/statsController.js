const { Appointment, Schedule, User, Department, Doctor, Patient } = require('../models');
const { AppError } = require('../middleware');
const logger = require('../utils/logger');
const { sequelize } = require('../config/database');
const { Op, fn, col, literal } = require('sequelize');
const moment = require('moment');

const statisticsService = require('../services/statisticsService');
const chartService = require('../services/chartService');
const exportService = require('../services/exportService');
const statisticsScheduler = require('../services/statisticsScheduler');

exports.getDashboardStats = async (req, res, next) => {
  try {
    const data = await statisticsService.getOverviewStats();
    res.status(200).json({ success: true, data });
  } catch (error) {
    logger.error('获取仪表板统计失败:', error);
    next(error);
  }
};

exports.getDailyAppointmentStats = async (req, res, next) => {
  try {
    const { startDate, endDate, groupBy = 'date' } = req.query;
    
    const stats = await statisticsService.getDailyAppointmentStats(startDate, endDate, groupBy);
    
    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('获取每日预约统计失败:', error);
    next(error);
  }
};

exports.getAppointmentTrendChart = async (req, res, next) => {
  try {
    const { startDate, endDate, groupBy = 'date' } = req.query;
    
    let chart;
    if (groupBy === 'week') {
      chart = await chartService.getWeeklyAppointmentTrendChart(startDate, endDate);
    } else if (groupBy === 'month') {
      chart = await chartService.getMonthlyAppointmentTrendChart(startDate, endDate);
    } else {
      chart = await chartService.getDailyAppointmentTrendChart(startDate, endDate);
    }
    
    res.status(200).json({
      success: true,
      data: chart
    });
  } catch (error) {
    logger.error('获取预约趋势图表失败:', error);
    next(error);
  }
};

exports.getSourceAnalysis = async (req, res, next) => {
  try {
    const { startDate, endDate, chart = false } = req.query;
    
    if (chart === 'true') {
      const chartData = await chartService.getSourceAnalysisChart(startDate, endDate);
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getSourceAnalysis(startDate, endDate);
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取来源分析失败:', error);
    next(error);
  }
};

exports.getChannelAnalysis = async (req, res, next) => {
  try {
    const { startDate, endDate, chart = false } = req.query;
    
    if (chart === 'true') {
      const chartData = await chartService.getChannelAnalysisChart(startDate, endDate);
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getChannelAnalysis(startDate, endDate);
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取渠道分析失败:', error);
    next(error);
  }
};

exports.getDepartmentStats = async (req, res, next) => {
  try {
    const { startDate, endDate, chart = false, ranking = false } = req.query;
    
    if (chart === 'true' || ranking === 'true') {
      const chartData = ranking === 'true' 
        ? await chartService.getDepartmentRankingChart(startDate, endDate)
        : await chartService.getDepartmentAppointmentChart(startDate, endDate);
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getDepartmentAppointmentStats(startDate, endDate);
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取科室统计失败:', error);
    next(error);
  }
};

exports.getDoctorWorkloadStats = async (req, res, next) => {
  try {
    const { startDate, endDate, doctorId, limit = 10, chart = false } = req.query;
    
    if (chart === 'true') {
      const chartData = await chartService.getDoctorWorkloadChart(startDate, endDate, parseInt(limit));
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getDoctorWorkloadStats(
        startDate, endDate, 
        doctorId ? parseInt(doctorId) : null, 
        parseInt(limit)
      );
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取医生工作量统计失败:', error);
    next(error);
  }
};

exports.getTimeSlotDistribution = async (req, res, next) => {
  try {
    const { startDate, endDate, chart = false } = req.query;
    
    if (chart === 'true') {
      const chartData = await chartService.getTimeSlotDistributionChart(startDate, endDate);
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getTimeSlotDistribution(startDate, endDate);
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取时段分布失败:', error);
    next(error);
  }
};

exports.getDailyVisitStats = async (req, res, next) => {
  try {
    const { startDate, endDate, chart = false } = req.query;
    
    if (chart === 'true') {
      const chartData = await chartService.getDailyVisitChart(startDate, endDate);
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getDailyVisitStats(startDate, endDate);
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取每日就诊统计失败:', error);
    next(error);
  }
};

exports.getUserRegistrationStats = async (req, res, next) => {
  try {
    const { startDate, endDate, groupBy = 'date', chart = false } = req.query;
    
    if (chart === 'true') {
      const chartData = await chartService.getUserRegistrationChart(startDate, endDate, groupBy);
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getUserRegistrationStats(startDate, endDate, groupBy);
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取用户注册统计失败:', error);
    next(error);
  }
};

exports.getUserRetentionStats = async (req, res, next) => {
  try {
    const { startDate, endDate, chart = false } = req.query;
    
    if (chart === 'true') {
      const chartData = await chartService.getUserRetentionChart(startDate, endDate);
      res.status(200).json({ success: true, data: chartData });
    } else {
      const stats = await statisticsService.getUserRetentionStats(startDate, endDate);
      res.status(200).json({ success: true, data: stats });
    }
  } catch (error) {
    logger.error('获取用户留存统计失败:', error);
    next(error);
  }
};

exports.getUserActivityStats = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    const start = startDate || moment().subtract(30, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const newUsers = await User.findAll({
      attributes: [
        [fn('DATE', col('createdAt')), 'date'],
        [fn('COUNT', col('id')), 'newUsers'],
        [literal(`SUM(CASE WHEN role = 'patient' THEN 1 ELSE 0 END)`), 'newPatients'],
        [literal(`SUM(CASE WHEN role = 'doctor' THEN 1 ELSE 0 END)`), 'newDoctors']
      ],
      where: {
        createdAt: { [Op.between]: [start, end] }
      },
      group: [fn('DATE', col('createdAt'))],
      order: [[fn('DATE', col('createdAt')), 'ASC']]
    });

    const activeUsers = await Appointment.findAll({
      attributes: [
        [fn('DATE', col('createdAt')), 'date'],
        [fn('COUNT', fn('DISTINCT', col('patientId'))), 'activePatients']
      ],
      where: {
        createdAt: { [Op.between]: [start, end] }
      },
      group: [fn('DATE', col('createdAt'))],
      order: [[fn('DATE', col('createdAt')), 'ASC']]
    });

    res.status(200).json({
      success: true,
      data: { newUsers, activeUsers }
    });
  } catch (error) {
    logger.error('获取用户活动统计失败:', error);
    next(error);
  }
};

exports.getAppointmentConversionStats = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    const start = startDate || moment().subtract(30, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const stats = await Appointment.findAll({
      attributes: [
        [fn('COUNT', col('id')), 'totalBooked'],
        [literal(`SUM(CASE WHEN status = 'confirmed' OR status = 'completed' THEN 1 ELSE 0 END)`), 'successCount'],
        [literal(`SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)`), 'cancelledCount'],
        [literal(`SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END)`), 'noShowCount']
      ],
      where: {
        appointmentDate: { [Op.between]: [start, end] }
      }
    });

    const result = stats[0]?.dataValues || {
      totalBooked: 0,
      successCount: 0,
      cancelledCount: 0,
      noShowCount: 0
    };

    const conversionRate = result.totalBooked > 0 
      ? ((result.successCount / result.totalBooked) * 100).toFixed(2) 
      : 0;

    const cancelledRate = result.totalBooked > 0 
      ? ((result.cancelledCount / result.totalBooked) * 100).toFixed(2) 
      : 0;

    res.status(200).json({
      success: true,
      data: {
        ...result,
        conversionRate: parseFloat(conversionRate),
        cancelledRate: parseFloat(cancelledRate)
      }
    });
  } catch (error) {
    logger.error('获取预约转化率统计失败:', error);
    next(error);
  }
};

exports.getHourlyDistributionStats = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    const start = startDate || moment().subtract(30, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const stats = await Appointment.findAll({
      attributes: [
        [fn('HOUR', col('appointmentTime')), 'hour'],
        [fn('COUNT', col('id')), 'count']
      ],
      where: {
        appointmentDate: { [Op.between]: [start, end] },
        status: { [Op.ne]: 'cancelled' }
      },
      group: [fn('HOUR', col('appointmentTime'))],
      order: [[fn('HOUR', col('appointmentTime')), 'ASC']]
    });

    const hourlyData = [];
    for (let hour = 0; hour < 24; hour++) {
      const stat = stats.find(s => s.getDataValue('hour') === hour);
      hourlyData.push({
        hour,
        count: stat ? stat.getDataValue('count') : 0
      });
    }

    res.status(200).json({
      success: true,
      data: hourlyData
    });
  } catch (error) {
    logger.error('获取时段分布统计失败:', error);
    next(error);
  }
};

exports.exportDailyAppointments = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const generatedBy = req.user?.id;
    
    const start = startDate || moment().subtract(7, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const result = await exportService.exportDailyAppointments(start, end, generatedBy);
    
    res.status(200).json({
      success: true,
      data: result,
      message: '导出成功'
    });
  } catch (error) {
    logger.error('导出预约数据失败:', error);
    next(error);
  }
};

exports.exportDepartmentAppointments = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const generatedBy = req.user?.id;
    
    const start = startDate || moment().startOf('month').format('YYYY-MM-DD');
    const end = endDate || moment().endOf('month').format('YYYY-MM-DD');

    const result = await exportService.exportDepartmentAppointments(start, end, generatedBy);
    
    res.status(200).json({
      success: true,
      data: result,
      message: '导出成功'
    });
  } catch (error) {
    logger.error('导出科室数据失败:', error);
    next(error);
  }
};

exports.exportDoctorWorkload = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const generatedBy = req.user?.id;
    
    const start = startDate || moment().startOf('month').format('YYYY-MM-DD');
    const end = endDate || moment().endOf('month').format('YYYY-MM-DD');

    const result = await exportService.exportDoctorWorkload(start, end, generatedBy);
    
    res.status(200).json({
      success: true,
      data: result,
      message: '导出成功'
    });
  } catch (error) {
    logger.error('导出医生工作量失败:', error);
    next(error);
  }
};

exports.exportUserStats = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const generatedBy = req.user?.id;
    
    const start = startDate || moment().subtract(30, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const result = await exportService.exportUserStats(start, end, generatedBy);
    
    res.status(200).json({
      success: true,
      data: result,
      message: '导出成功'
    });
  } catch (error) {
    logger.error('导出用户统计失败:', error);
    next(error);
  }
};

exports.exportFullReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const generatedBy = req.user?.id;
    
    const start = startDate || moment().subtract(30, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const result = await exportService.exportFullReport(start, end, generatedBy);
    
    res.status(200).json({
      success: true,
      data: result,
      message: '导出成功'
    });
  } catch (error) {
    logger.error('导出完整报表失败:', error);
    next(error);
  }
};

exports.getExportHistory = async (req, res, next) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;
    
    const result = await exportService.getExportHistory(parseInt(page), parseInt(pageSize));
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('获取导出历史失败:', error);
    next(error);
  }
};

exports.downloadExport = async (req, res, next) => {
  try {
    const { logId } = req.params;
    
    const { filePath, fileName } = await exportService.getExportFilePath(logId);
    
    res.download(filePath, fileName);
  } catch (error) {
    logger.error('下载导出文件失败:', error);
    next(error);
  }
};

exports.triggerDailyStatistics = async (req, res, next) => {
  try {
    const { date } = req.query;
    
    const result = date 
      ? await statisticsScheduler.generateDailyStatistics(date)
      : await statisticsScheduler.runManualDaily();
    
    res.status(200).json({
      success: result.success,
      data: result,
      message: result.success ? '统计数据生成成功' : '统计数据生成失败'
    });
  } catch (error) {
    logger.error('触发每日统计失败:', error);
    next(error);
  }
};

exports.triggerWeeklyReport = async (req, res, next) => {
  try {
    const result = await statisticsScheduler.runManualWeekly();
    
    res.status(200).json({
      success: result.success,
      data: result,
      message: result.success ? '周报生成成功' : '周报生成失败'
    });
  } catch (error) {
    logger.error('触发周报失败:', error);
    next(error);
  }
};

exports.triggerMonthlyReport = async (req, res, next) => {
  try {
    const result = await statisticsScheduler.runManualMonthly();
    
    res.status(200).json({
      success: result.success,
      data: result,
      message: result.success ? '月报生成成功' : '月报生成失败'
    });
  } catch (error) {
    logger.error('触发月报失败:', error);
    next(error);
  }
};

exports.backfillStatistics = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.body;
    
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: '请提供开始日期和结束日期'
      });
    }

    const result = await statisticsScheduler.backfillStatistics(startDate, endDate);
    
    res.status(200).json({
      success: true,
      data: result,
      message: `统计数据回填完成: 成功${result.successCount}条，失败${result.failCount}条`
    });
  } catch (error) {
    logger.error('回填统计数据失败:', error);
    next(error);
  }
};

exports.cleanupOldData = async (req, res, next) => {
  try {
    const { daysToKeep = 90 } = req.body;
    
    const result = await statisticsScheduler.cleanupOldData(parseInt(daysToKeep));
    
    res.status(200).json({
      success: result.success,
      data: result,
      message: result.success ? '数据清理完成' : '数据清理失败'
    });
  } catch (error) {
    logger.error('清理过期数据失败:', error);
    next(error);
  }
};

exports.getChartsOverview = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    const start = startDate || moment().subtract(7, 'days').format('YYYY-MM-DD');
    const end = endDate || moment().format('YYYY-MM-DD');

    const [
      overview,
      appointmentTrend,
      departmentRanking,
      sourceAnalysis,
      channelAnalysis,
      timeSlotDist
    ] = await Promise.all([
      chartService.getOverviewDashboard(),
      chartService.getDailyAppointmentTrendChart(start, end),
      chartService.getDepartmentRankingChart(start, end),
      chartService.getSourceAnalysisChart(start, end),
      chartService.getChannelAnalysisChart(start, end),
      chartService.getTimeSlotDistributionChart(start, end)
    ]);

    res.status(200).json({
      success: true,
      data: {
        overview,
        appointmentTrend,
        departmentRanking,
        sourceAnalysis,
        channelAnalysis,
        timeSlotDist
      }
    });
  } catch (error) {
    logger.error('获取图表概览失败:', error);
    next(error);
  }
};
