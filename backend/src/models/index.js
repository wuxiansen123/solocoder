const { sequelize } = require('../config/database');

const User = require('./User');
const Department = require('./Department');
const Doctor = require('./Doctor');
const Patient = require('./Patient');
const Schedule = require('./Schedule');
const Appointment = require('./Appointment');
const AppointmentStatusHistory = require('./AppointmentStatusHistory');
const AppointmentModificationHistory = require('./AppointmentModificationHistory');
const AppointmentCancellation = require('./AppointmentCancellation');
const NotificationTemplate = require('./NotificationTemplate');
const NotificationRecord = require('./NotificationRecord');
const NotificationSetting = require('./NotificationSetting');
const UserDevice = require('./UserDevice');
const StatisticsDailyAppointment = require('./StatisticsDailyAppointment');
const StatisticsDepartmentAppointment = require('./StatisticsDepartmentAppointment');
const StatisticsDoctorAppointment = require('./StatisticsDoctorAppointment');
const StatisticsTimeSlot = require('./StatisticsTimeSlot');
const StatisticsUserActivity = require('./StatisticsUserActivity');
const ReportGenerationLog = require('./ReportGenerationLog');
const VerificationCode = require('./VerificationCode');
const Log = require('./Log');
const AuditLog = require('./AuditLog');

module.exports = {
  sequelize,
  User,
  Department,
  Doctor,
  Patient,
  Schedule,
  Appointment,
  AppointmentStatusHistory,
  AppointmentModificationHistory,
  AppointmentCancellation,
  NotificationTemplate,
  NotificationRecord,
  NotificationSetting,
  UserDevice,
  StatisticsDailyAppointment,
  StatisticsDepartmentAppointment,
  StatisticsDoctorAppointment,
  StatisticsTimeSlot,
  StatisticsUserActivity,
  ReportGenerationLog,
  VerificationCode,
  Log,
  AuditLog
};
