const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate, validate } = require('../middleware');

router.post('/send-code', validate('sendCode'), authController.sendVerificationCode);

router.post('/register', validate('register'), authController.register);

router.post('/login', validate('login'), authController.login);

router.get('/me', authenticate, authController.getCurrentUser);

router.post('/logout', authenticate, authController.logout);

router.post('/refresh', authenticate, authController.refreshToken);

module.exports = router;
