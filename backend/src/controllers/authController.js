const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User, VerificationCode } = require('../models');
const { AppError } = require('../middleware');
const config = require('../config');
const logger = require('../utils/logger');
const smsService = require('../services/smsService');

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      phone: user.phone,
      role: user.role
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
};

exports.sendVerificationCode = async (req, res, next) => {
  try {
    const { phone, type } = req.validatedData;

    const existingCode = await VerificationCode.findOne({
      where: {
        phone,
        type,
        used: false,
        expiresAt: { [Op.gt]: new Date() }
      }
    });

    if (existingCode) {
      return res.status(429).json({
        success: false,
        message: '验证码发送过于频繁，请稍后再试'
      });
    }

    const code = smsService.generateCode();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await VerificationCode.create({
      phone,
      code,
      type,
      expiresAt
    });

    await smsService.sendSms(phone, code, type);

    logger.info(`验证码已发送到: ${phone}`);

    res.status(200).json({
      success: true,
      message: '验证码已发送',
      data: config.app.env === 'development' ? { code } : null
    });
  } catch (error) {
    logger.error('发送验证码失败:', error);
    next(error);
  }
};

exports.register = async (req, res, next) => {
  try {
    const { phone, password, name, code } = req.validatedData;

    const existingUser = await User.findOne({ where: { phone } });
    if (existingUser) {
      throw new AppError('该手机号已注册', 409);
    }

    const validCode = await VerificationCode.findOne({
      where: {
        phone,
        code,
        type: 'register',
        used: false,
        expiresAt: { [Op.gt]: new Date() }
      }
    });

    if (!validCode) {
      throw new AppError('验证码无效或已过期', 400);
    }

    const user = await User.create({
      phone,
      password,
      name,
      role: 'patient'
    });

    await validCode.update({ used: true });

    const token = generateToken(user);

    logger.info(`用户注册成功: ${user.id}`);

    res.status(201).json({
      success: true,
      message: '注册成功',
      data: {
        user: {
          id: user.id,
          phone: user.phone,
          name: user.name,
          role: user.role
        },
        token
      }
    });
  } catch (error) {
    logger.error('用户注册失败:', error);
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { phone, password } = req.validatedData;

    const user = await User.findOne({ where: { phone } });
    if (!user) {
      throw new AppError('手机号或密码错误', 401);
    }

    if (!user.isActive) {
      throw new AppError('账户已被禁用', 403);
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      throw new AppError('手机号或密码错误', 401);
    }

    await user.update({ lastLoginAt: new Date() });

    const token = generateToken(user);

    logger.info(`用户登录成功: ${user.id}`);

    res.status(200).json({
      success: true,
      message: '登录成功',
      data: {
        user: {
          id: user.id,
          phone: user.phone,
          name: user.name,
          role: user.role,
          avatar: user.avatar
        },
        token
      }
    });
  } catch (error) {
    logger.error('用户登录失败:', error);
    next(error);
  }
};

exports.getCurrentUser = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      throw new AppError('用户不存在', 404);
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    logger.error('获取当前用户失败:', error);
    next(error);
  }
};

exports.logout = async (req, res, next) => {
  try {
    logger.info(`用户登出: ${req.user.id}`);
    
    res.status(200).json({
      success: true,
      message: '登出成功'
    });
  } catch (error) {
    logger.error('用户登出失败:', error);
    next(error);
  }
};

exports.refreshToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader.substring(7);
    
    const decoded = jwt.verify(token, config.jwt.secret, { ignoreExpiration: true });
    
    const user = await User.findByPk(decoded.id);
    if (!user || !user.isActive) {
      throw new AppError('用户不存在或已被禁用', 404);
    }

    const newToken = generateToken(user);

    res.status(200).json({
      success: true,
      data: {
        token: newToken
      }
    });
  } catch (error) {
    logger.error('刷新令牌失败:', error);
    next(error);
  }
};
