const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');
const logger = require('../utils/logger');
const moment = require('moment');

const statisticsService = require('./statisticsService');
const { ReportGenerationLog } = require('../models');

const config = require('../config');

class ExportService {
  constructor() {
    this.exportDir = path.join(__dirname, '../../exports');
    this.ensureExportDir();
  }

  ensureExportDir() {
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
  }

  async createWorkbook() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Medical Appointment System';
    workbook.created = new Date();
    workbook.modified = new Date();
    
    return workbook;
  }

  addSheetHeaders(worksheet, headers) {
    worksheet.addRow(headers);
    worksheet.getRow(1).font = { bold: true, size: 12 };
    worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    headers.forEach((_, index) => {
      worksheet.getColumn(index + 1).width = 20;
    });
  }

  async exportDailyAppointments(startDate, endDate, generatedBy = null) {
    logger.info(`[Export] 开始导出自 ${startDate} 至 ${endDate} 的预约数据`);

    const log = await ReportGenerationLog.create({
      reportType: 'custom',
      reportName: `预约统计报表_${moment().format('YYYYMMDD_HHmmss')}`,
      startDate,
      endDate,
      status: 'processing',
      generatedBy
    });

    try {
      const stats = await statisticsService.getDailyAppointmentStats(startDate, endDate, 'date');
      const workbook = await this.createWorkbook();
      
      const worksheet = workbook.addWorksheet('每日预约统计');
      this.addSheetHeaders(worksheet, [
        '日期', '总预约数', '待确认', '已确认', '已完成', 
        '已取消', '未到诊', '线上', '线下', 'APP', 
        '小程序', '网站', '电话', '现场'
      ]);

      stats.forEach(day => {
        worksheet.addRow([
          day.date,
          day.total,
          day.pending,
          day.confirmed,
          day.completed,
          day.cancelled,
          day.noShow,
          day.online,
          day.offline,
          day.app,
          day.miniprogram,
          day.web,
          day.phone,
          day.walkin
        ]);
      });

      const fileName = `daily_appointments_${moment().format('YYYYMMDD_HHmmss')}.xlsx`;
      const filePath = path.join(this.exportDir, fileName);
      
      await workbook.xlsx.writeFile(filePath);
      const fileStats = fs.statSync(filePath);

      await log.update({
        status: 'completed',
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        completedAt: new Date()
      });

      logger.info(`[Export] 预约数据导出完成: ${fileName}`);

      return {
        success: true,
        fileName,
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        logId: log.id
      };
    } catch (error) {
      logger.error('[Export] 预约数据导出失败:', error);
      await log.update({
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      throw error;
    }
  }

  async exportDepartmentAppointments(startDate, endDate, generatedBy = null) {
    logger.info(`[Export] 开始导出自 ${startDate} 至 ${endDate} 的科室预约数据`);

    const log = await ReportGenerationLog.create({
      reportType: 'custom',
      reportName: `科室预约统计报表_${moment().format('YYYYMMDD_HHmmss')}`,
      startDate,
      endDate,
      status: 'processing',
      generatedBy
    });

    try {
      const stats = await statisticsService.getDepartmentAppointmentStats(startDate, endDate);
      const workbook = await this.createWorkbook();
      
      const worksheet = workbook.addWorksheet('科室预约统计');
      this.addSheetHeaders(worksheet, [
        '科室名称', '总预约数', '待确认', '已确认', '已完成', '已取消'
      ]);

      stats.forEach(dept => {
        worksheet.addRow([
          dept.departmentName,
          dept.total,
          dept.pending,
          dept.confirmed,
          dept.completed,
          dept.cancelled
        ]);
      });

      const fileName = `department_appointments_${moment().format('YYYYMMDD_HHmmss')}.xlsx`;
      const filePath = path.join(this.exportDir, fileName);
      
      await workbook.xlsx.writeFile(filePath);
      const fileStats = fs.statSync(filePath);

      await log.update({
        status: 'completed',
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        completedAt: new Date()
      });

      logger.info(`[Export] 科室预约数据导出完成: ${fileName}`);

      return {
        success: true,
        fileName,
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        logId: log.id
      };
    } catch (error) {
      logger.error('[Export] 科室预约数据导出失败:', error);
      await log.update({
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      throw error;
    }
  }

  async exportDoctorWorkload(startDate, endDate, generatedBy = null) {
    logger.info(`[Export] 开始导出自 ${startDate} 至 ${endDate} 的医生工作量数据`);

    const log = await ReportGenerationLog.create({
      reportType: 'custom',
      reportName: `医生工作量报表_${moment().format('YYYYMMDD_HHmmss')}`,
      startDate,
      endDate,
      status: 'processing',
      generatedBy
    });

    try {
      const stats = await statisticsService.getDoctorWorkloadStats(startDate, endDate, null, 100);
      const workbook = await this.createWorkbook();
      
      const worksheet = workbook.addWorksheet('医生工作量');
      this.addSheetHeaders(worksheet, [
        '医生姓名', '科室', '总预约数', '待确认', '已确认', '已完成', '已取消', '工作时长(小时)'
      ]);

      stats.forEach(doc => {
        worksheet.addRow([
          doc.doctorName,
          doc.departmentName,
          doc.total,
          doc.pending,
          doc.confirmed,
          doc.completed,
          doc.cancelled,
          doc.workHours
        ]);
      });

      const fileName = `doctor_workload_${moment().format('YYYYMMDD_HHmmss')}.xlsx`;
      const filePath = path.join(this.exportDir, fileName);
      
      await workbook.xlsx.writeFile(filePath);
      const fileStats = fs.statSync(filePath);

      await log.update({
        status: 'completed',
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        completedAt: new Date()
      });

      logger.info(`[Export] 医生工作量数据导出完成: ${fileName}`);

      return {
        success: true,
        fileName,
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        logId: log.id
      };
    } catch (error) {
      logger.error('[Export] 医生工作量数据导出失败:', error);
      await log.update({
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      throw error;
    }
  }

  async exportUserStats(startDate, endDate, generatedBy = null) {
    logger.info(`[Export] 开始导出自 ${startDate} 至 ${endDate} 的用户统计数据`);

    const log = await ReportGenerationLog.create({
      reportType: 'custom',
      reportName: `用户统计报表_${moment().format('YYYYMMDD_HHmmss')}`,
      startDate,
      endDate,
      status: 'processing',
      generatedBy
    });

    try {
      const stats = await statisticsService.getUserRegistrationStats(startDate, endDate, 'date');
      const workbook = await this.createWorkbook();
      
      const worksheet = workbook.addWorksheet('用户统计');
      this.addSheetHeaders(worksheet, [
        '日期', '新用户数', '新患者数', '新医生数', '活跃用户', '活跃患者',
        '1日留存率', '7日留存率', '30日留存率'
      ]);

      stats.forEach(day => {
        worksheet.addRow([
          day.date,
          day.newUsers,
          day.newPatients,
          day.newDoctors,
          day.activeUsers,
          day.activePatients,
          `${day.retention1d}%`,
          `${day.retention7d}%`,
          `${day.retention30d}%`
        ]);
      });

      const fileName = `user_stats_${moment().format('YYYYMMDD_HHmmss')}.xlsx`;
      const filePath = path.join(this.exportDir, fileName);
      
      await workbook.xlsx.writeFile(filePath);
      const fileStats = fs.statSync(filePath);

      await log.update({
        status: 'completed',
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        completedAt: new Date()
      });

      logger.info(`[Export] 用户统计数据导出完成: ${fileName}`);

      return {
        success: true,
        fileName,
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        logId: log.id
      };
    } catch (error) {
      logger.error('[Export] 用户统计数据导出失败:', error);
      await log.update({
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      throw error;
    }
  }

  async exportFullReport(startDate, endDate, generatedBy = null) {
    logger.info(`[Export] 开始导出自 ${startDate} 至 ${endDate} 的完整报表`);

    const log = await ReportGenerationLog.create({
      reportType: 'custom',
      reportName: `综合统计报表_${moment().format('YYYYMMDD_HHmmss')}`,
      startDate,
      endDate,
      status: 'processing',
      generatedBy
    });

    try {
      const workbook = await this.createWorkbook();

      const [dailyStats, deptStats, doctorStats, userStats, timeSlotStats] = await Promise.all([
        statisticsService.getDailyAppointmentStats(startDate, endDate, 'date'),
        statisticsService.getDepartmentAppointmentStats(startDate, endDate),
        statisticsService.getDoctorWorkloadStats(startDate, endDate, null, 100),
        statisticsService.getUserRegistrationStats(startDate, endDate, 'date'),
        statisticsService.getTimeSlotDistribution(startDate, endDate)
      ]);

      const dailySheet = workbook.addWorksheet('每日预约');
      this.addSheetHeaders(dailySheet, [
        '日期', '总预约数', '待确认', '已确认', '已完成', '已取消', '未到诊'
      ]);
      dailyStats.forEach(day => {
        dailySheet.addRow([
          day.date, day.total, day.pending, day.confirmed, 
          day.completed, day.cancelled, day.noShow
        ]);
      });

      const deptSheet = workbook.addWorksheet('科室统计');
      this.addSheetHeaders(deptSheet, [
        '科室名称', '总预约数', '待确认', '已确认', '已完成', '已取消'
      ]);
      deptStats.forEach(dept => {
        deptSheet.addRow([
          dept.departmentName, dept.total, dept.pending, 
          dept.confirmed, dept.completed, dept.cancelled
        ]);
      });

      const doctorSheet = workbook.addWorksheet('医生工作量');
      this.addSheetHeaders(doctorSheet, [
        '医生姓名', '科室', '总预约数', '已完成', '工作时长'
      ]);
      doctorStats.forEach(doc => {
        doctorSheet.addRow([
          doc.doctorName, doc.departmentName, doc.total, doc.completed, doc.workHours
        ]);
      });

      const userSheet = workbook.addWorksheet('用户统计');
      this.addSheetHeaders(userSheet, [
        '日期', '新用户数', '新患者数', '新医生数'
      ]);
      userStats.forEach(day => {
        userSheet.addRow([
          day.date, day.newUsers, day.newPatients, day.newDoctors
        ]);
      });

      const timeSheet = workbook.addWorksheet('时段分布');
      this.addSheetHeaders(timeSheet, ['时段', '预约数']);
      timeSlotStats.forEach(slot => {
        timeSheet.addRow([slot.hourLabel, slot.count]);
      });

      const fileName = `full_report_${moment().format('YYYYMMDD_HHmmss')}.xlsx`;
      const filePath = path.join(this.exportDir, fileName);
      
      await workbook.xlsx.writeFile(filePath);
      const fileStats = fs.statSync(filePath);

      await log.update({
        status: 'completed',
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        completedAt: new Date()
      });

      logger.info(`[Export] 完整报表导出完成: ${fileName}`);

      return {
        success: true,
        fileName,
        filePath: `/exports/${fileName}`,
        fileSize: fileStats.size,
        logId: log.id
      };
    } catch (error) {
      logger.error('[Export] 完整报表导出失败:', error);
      await log.update({
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      throw error;
    }
  }

  async getExportHistory(page = 1, pageSize = 20) {
    const offset = (page - 1) * pageSize;
    
    const { count, rows } = await ReportGenerationLog.findAndCountAll({
      order: [['createdAt', 'DESC']],
      offset,
      limit: pageSize
    });

    return {
      logs: rows,
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages: Math.ceil(count / pageSize)
      }
    };
  }

  async getExportFilePath(logId) {
    const log = await ReportGenerationLog.findByPk(logId);
    
    if (!log || log.status !== 'completed') {
      throw new Error('报表不存在或尚未生成');
    }

    const fullPath = path.join(this.exportDir, path.basename(log.filePath));
    
    if (!fs.existsSync(fullPath)) {
      throw new Error('文件不存在');
    }

    return {
      filePath: fullPath,
      fileName: path.basename(log.filePath),
      log
    };
  }

  async cleanOldExports(daysToKeep = 30) {
    const cutoffDate = moment().subtract(daysToKeep, 'days').toDate();
    
    const oldLogs = await ReportGenerationLog.findAll({
      where: {
        createdAt: { [require('sequelize').Op.lt]: cutoffDate }
      }
    });

    let deletedCount = 0;
    
    for (const log of oldLogs) {
      if (log.filePath) {
        const fullPath = path.join(this.exportDir, path.basename(log.filePath));
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
          deletedCount++;
        }
      }
      await log.destroy();
    }

    logger.info(`[Export] 清理了 ${deletedCount} 个过期导出文件`);
    return deletedCount;
  }
}

module.exports = new ExportService();
