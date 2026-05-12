const logger = require('../utils/logger');
const moment = require('moment');
const cron = require('node-cron');

const statisticsService = require('./statisticsService');
const exportService = require('./exportService');
const { ReportGenerationLog } = require('../models');

class StatisticsScheduler {
  constructor() {
    this.isRunning = false;
    this.jobs = [];
  }

  start() {
    if (this.isRunning) {
      logger.info('[StatisticsScheduler] 统计调度器已在运行中');
      return;
    }

    logger.info('[StatisticsScheduler] 启动统计调度器...');

    this.jobs.push(cron.schedule('0 2 * * *', () => this.generateDailyStatistics()));
    this.jobs.push(cron.schedule('0 3 * * 1', () => this.generateWeeklyReport()));
    this.jobs.push(cron.schedule('0 4 1 * *', () => this.generateMonthlyReport()));
    this.jobs.push(cron.schedule('0 5 * * 0', () => this.cleanupOldData()));

    this.isRunning = true;
    logger.info('[StatisticsScheduler] 统计调度器已启动');
  }

  stop() {
    logger.info('[StatisticsScheduler] 停止统计调度器...');
    
    for (const job of this.jobs) {
      job.stop();
    }
    
    this.jobs = [];
    this.isRunning = false;
    
    logger.info('[StatisticsScheduler] 统计调度器已停止');
  }

  async generateDailyStatistics(date) {
    const targetDate = date || moment().subtract(1, 'days').format('YYYY-MM-DD');
    
    logger.info(`[StatisticsScheduler] 开始生成 ${targetDate} 的每日统计数据`);
    
    try {
      const result = await statisticsService.generateDailyStatistics(targetDate);
      
      logger.info(`[StatisticsScheduler] 每日统计数据生成完成: ${targetDate}`);
      logger.info(`[StatisticsScheduler] 统计概要: ${JSON.stringify({
        daily: result.daily?.statDate,
        departmentCount: result.department?.length || 0,
        doctorCount: result.doctor?.length || 0,
        timeSlotCount: result.timeSlot?.length || 0,
        userStats: result.user
      })}`);

      return { success: true, date: targetDate, data: result };
    } catch (error) {
      logger.error(`[StatisticsScheduler] 每日统计数据生成失败: ${targetDate}`, error);
      return { success: false, date: targetDate, error: error.message };
    }
  }

  async generateWeeklyReport() {
    const endDate = moment().subtract(1, 'days').format('YYYY-MM-DD');
    const startDate = moment().subtract(7, 'days').format('YYYY-MM-DD');
    const reportName = `周统计报表_${moment(startDate).format('YYYYMMDD')}_${moment(endDate).format('YYYYMMDD')}`;

    logger.info(`[StatisticsScheduler] 开始生成周报: ${reportName}`);

    const log = await ReportGenerationLog.create({
      reportType: 'weekly',
      reportName,
      startDate,
      endDate,
      status: 'processing'
    });

    try {
      const result = await exportService.exportFullReport(startDate, endDate);
      
      await log.update({
        status: 'completed',
        filePath: result.filePath,
        fileSize: result.fileSize,
        completedAt: new Date()
      });

      logger.info(`[StatisticsScheduler] 周报生成完成: ${reportName}`);
      return { success: true, reportName, filePath: result.filePath };
    } catch (error) {
      logger.error(`[StatisticsScheduler] 周报生成失败: ${reportName}`, error);
      await log.update({
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      return { success: false, reportName, error: error.message };
    }
  }

  async generateMonthlyReport() {
    const endDate = moment().subtract(1, 'days').format('YYYY-MM-DD');
    const startDate = moment().subtract(30, 'days').format('YYYY-MM-DD');
    const reportName = `月统计报表_${moment(startDate).format('YYYYMM')}`;

    logger.info(`[StatisticsScheduler] 开始生成月报: ${reportName}`);

    const log = await ReportGenerationLog.create({
      reportType: 'monthly',
      reportName,
      startDate,
      endDate,
      status: 'processing'
    });

    try {
      const result = await exportService.exportFullReport(startDate, endDate);
      
      await log.update({
        status: 'completed',
        filePath: result.filePath,
        fileSize: result.fileSize,
        completedAt: new Date()
      });

      logger.info(`[StatisticsScheduler] 月报生成完成: ${reportName}`);
      return { success: true, reportName, filePath: result.filePath };
    } catch (error) {
      logger.error(`[StatisticsScheduler] 月报生成失败: ${reportName}`, error);
      await log.update({
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      return { success: false, reportName, error: error.message };
    }
  }

  async cleanupOldData(daysToKeep = 90) {
    logger.info(`[StatisticsScheduler] 开始清理 ${daysToKeep} 天前的过期数据`);

    try {
      const exportDeleted = await exportService.cleanOldExports(daysToKeep);
      
      const Op = require('sequelize').Op;
      const cutoffDate = moment().subtract(daysToKeep, 'days').toDate();
      
      const statsDeleted = await ReportGenerationLog.destroy({
        where: {
          createdAt: { [Op.lt]: cutoffDate },
          status: 'completed'
        }
      });

      logger.info(`[StatisticsScheduler] 数据清理完成: 导出文件=${exportDeleted}, 报表记录=${statsDeleted}`);
      
      return { 
        success: true, 
        exportDeleted, 
        statsDeleted 
      };
    } catch (error) {
      logger.error('[StatisticsScheduler] 数据清理失败:', error);
      return { success: false, error: error.message };
    }
  }

  async backfillStatistics(startDate, endDate) {
    logger.info(`[StatisticsScheduler] 开始回填 ${startDate} 至 ${endDate} 的统计数据`);

    const start = moment(startDate);
    const end = moment(endDate);
    const results = [];

    let current = moment(start);
    while (current.isSameOrBefore(end, 'day')) {
      const dateStr = current.format('YYYY-MM-DD');
      try {
        const result = await this.generateDailyStatistics(dateStr);
        results.push({ date: dateStr, success: result.success });
      } catch (error) {
        logger.error(`[StatisticsScheduler] 回填统计数据失败: ${dateStr}`, error);
        results.push({ date: dateStr, success: false, error: error.message });
      }
      current.add(1, 'day');
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    logger.info(`[StatisticsScheduler] 统计数据回填完成: 成功=${successCount}, 失败=${failCount}`);
    
    return {
      total: results.length,
      successCount,
      failCount,
      results
    };
  }

  async runManualDaily() {
    logger.info('[StatisticsScheduler] 手动触发每日统计生成');
    return this.generateDailyStatistics();
  }

  async runManualWeekly() {
    logger.info('[StatisticsScheduler] 手动触发周报生成');
    return this.generateWeeklyReport();
  }

  async runManualMonthly() {
    logger.info('[StatisticsScheduler] 手动触发月报生成');
    return this.generateMonthlyReport();
  }
}

module.exports = new StatisticsScheduler();
