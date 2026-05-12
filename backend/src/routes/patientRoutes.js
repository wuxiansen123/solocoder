const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patientController');
const { authenticate, authorize, validate } = require('../middleware');

router.use(authenticate);
router.use(authorize('patient', 'admin'));

router.get('/profile', patientController.getProfile);
router.put('/profile', validate('patientProfile'), patientController.updateProfile);

module.exports = router;
