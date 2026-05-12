const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');

router.get('/templates', notificationController.getTemplates);
router.get('/templates/:id', notificationController.getTemplate);
router.post('/templates', notificationController.createTemplate);
router.put('/templates/:id', notificationController.updateTemplate);
router.delete('/templates/:id', notificationController.deleteTemplate);

router.get('/records', notificationController.getNotificationRecords);
router.get('/stats', notificationController.getNotificationStats);
router.post('/records/:id/open', notificationController.recordNotificationOpen);
router.post('/records/:id/click', notificationController.recordNotificationClick);

router.get('/settings', notificationController.getUserSettings);
router.get('/settings/:userId', notificationController.getUserSettings);
router.put('/settings', notificationController.updateUserSettings);
router.put('/settings/:userId', notificationController.updateUserSettings);

router.post('/devices/register', notificationController.registerDevice);
router.delete('/devices/:deviceId', notificationController.unregisterDevice);

router.post('/manual-reminder', notificationController.triggerManualReminder);
router.post('/batch-reminders', notificationController.triggerBatchReminders);
router.post('/test-notification', notificationController.sendTestNotification);

router.get('/queue/status', notificationController.getQueueStatus);
router.post('/queue/clear', notificationController.clearQueue);

module.exports = router;
