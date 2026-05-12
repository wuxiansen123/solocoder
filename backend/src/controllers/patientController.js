const { Patient, User } = require('../models');
const { AppError } = require('../middleware');
const logger = require('../utils/logger');

exports.getProfile = async (req, res, next) => {
  try {
    const patient = await Patient.findOne({
      where: { userId: req.user.id },
      include: [{
        model: User,
        as: 'user',
        attributes: { exclude: ['password'] }
      }]
    });

    res.status(200).json({
      success: true,
      data: patient
    });
  } catch (error) {
    logger.error('获取患者档案失败:', error);
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const validatedData = req.validatedData;

    const patient = await Patient.findOne({
      where: { userId: req.user.id }
    });

    if (patient) {
      await patient.update(validatedData);
    } else {
      await Patient.create({
        userId: req.user.id,
        ...validatedData
      });
    }

    logger.info(`患者档案更新成功: ${req.user.id}`);

    res.status(200).json({
      success: true,
      message: '档案更新成功'
    });
  } catch (error) {
    logger.error('更新患者档案失败:', error);
    next(error);
  }
};
