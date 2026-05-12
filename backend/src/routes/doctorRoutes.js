const express = require('express');
const router = express.Router();
const doctorController = require('../controllers/doctorController');
const { authenticate, authorize } = require('../middleware');

router.get('/', doctorController.getAllDoctors);
router.get('/:id', doctorController.getDoctorById);

router.use(authenticate);
router.use(authorize('admin'));

router.post('/', doctorController.createDoctor);
router.put('/:id', doctorController.updateDoctor);
router.delete('/:id', doctorController.deleteDoctor);

module.exports = router;
