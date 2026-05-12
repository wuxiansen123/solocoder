const express = require('express');
const router = express.Router();
const appointmentController = require('../controllers/appointmentController');
const appointmentEnhancedController = require('../controllers/appointmentEnhancedController');
const { authenticate, authorize, validate } = require('../middleware');

router.use(authenticate);

router.get('/my', authorize('patient'), appointmentController.getMyAppointments);
router.get('/doctor', authorize('doctor'), appointmentController.getDoctorAppointments);

router.get('/:id', appointmentEnhancedController.getAppointmentDetail);

router.post('/conflicts', appointmentEnhancedController.checkConflicts);

router.get('/cancellation-reasons', appointmentEnhancedController.getCancellationReasons);

router.get('/:id/state', appointmentEnhancedController.getAppointmentStateInfo);

router.get('/:id/history', appointmentEnhancedController.getAppointmentHistory);

router.put('/:id/modify', appointmentEnhancedController.modifyAppointment);

router.post('/:id/cancel-enhanced', appointmentEnhancedController.cancelAppointment);

router.post('/batch/cancel', appointmentEnhancedController.batchCancelAppointments);

router.post('/', authorize('patient'), validate('createAppointment'), appointmentController.createAppointment);
router.post('/:id/cancel', authorize('patient'), appointmentController.cancelAppointment);

router.use(authorize('doctor', 'admin'));

router.get('/', appointmentController.getAllAppointments);
router.patch('/:id/status', appointmentEnhancedController.updateAppointmentStatus);
router.patch('/:id/status-enhanced', appointmentEnhancedController.updateAppointmentStatus);

module.exports = router;
