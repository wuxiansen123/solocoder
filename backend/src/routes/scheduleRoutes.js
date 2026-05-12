const express = require('express');
const router = express.Router();
const scheduleController = require('../controllers/scheduleController');
const { authenticate, authorize, validate } = require('../middleware');

router.get('/', authenticate, scheduleController.getDoctorSchedules);
router.get('/:id', authenticate, scheduleController.getScheduleById);
router.get('/:id/appointments', authenticate, authorize('doctor', 'admin'), scheduleController.getScheduleAppointments);

router.use(authenticate);
router.use(authorize('doctor', 'admin'));

router.post('/', validate('createSchedule'), scheduleController.createSchedule);
router.post('/batch', scheduleController.createBatchSchedules);
router.put('/:id', scheduleController.updateSchedule);
router.delete('/:id', scheduleController.deleteSchedule);

module.exports = router;
