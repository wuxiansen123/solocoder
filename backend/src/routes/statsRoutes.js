const express = require('express');
const router = express.Router();
const statsController = require('../controllers/statsController');
const { authenticate, authorize } = require('../middleware');

router.use(authenticate);

router.get('/dashboard', statsController.getDashboardStats);

router.use(authorize('admin', 'doctor'));

router.get('/daily-appointments', statsController.getDailyAppointmentStats);
router.get('/appointment-trend', statsController.getAppointmentTrendChart);
router.get('/source-analysis', statsController.getSourceAnalysis);
router.get('/channel-analysis', statsController.getChannelAnalysis);

router.get('/departments', statsController.getDepartmentStats);
router.get('/doctor-workload', statsController.getDoctorWorkloadStats);
router.get('/time-slot-distribution', statsController.getTimeSlotDistribution);
router.get('/daily-visits', statsController.getDailyVisitStats);

router.get('/user-registration', statsController.getUserRegistrationStats);
router.get('/user-retention', statsController.getUserRetentionStats);
router.get('/user-activity', statsController.getUserActivityStats);
router.get('/conversion', statsController.getAppointmentConversionStats);
router.get('/hourly-distribution', statsController.getHourlyDistributionStats);

router.get('/charts-overview', statsController.getChartsOverview);

router.use(authorize('admin'));

router.get('/export/daily-appointments', statsController.exportDailyAppointments);
router.get('/export/department-appointments', statsController.exportDepartmentAppointments);
router.get('/export/doctor-workload', statsController.exportDoctorWorkload);
router.get('/export/user-stats', statsController.exportUserStats);
router.get('/export/full-report', statsController.exportFullReport);
router.get('/export/history', statsController.getExportHistory);
router.get('/export/download/:logId', statsController.downloadExport);

router.post('/trigger/daily-stats', statsController.triggerDailyStatistics);
router.post('/trigger/weekly-report', statsController.triggerWeeklyReport);
router.post('/trigger/monthly-report', statsController.triggerMonthlyReport);
router.post('/backfill', statsController.backfillStatistics);
router.post('/cleanup', statsController.cleanupOldData);

module.exports = router;
