const { Doctor, User, Department } = require('../models');
const { AppError } = require('../middleware');
const logger = require('../utils/logger');
const { getCache, setCache, deleteCache } = require('../config/redis');

const CACHE_KEY_PREFIX = 'doctors:';
const CACHE_TTL = 1800;

exports.getAllDoctors = async (req, res, next) => {
  try {
    const { departmentId, page = 1, limit = 10 } = req.query;
    const cacheKey = `${CACHE_KEY_PREFIX}list:${departmentId || 'all'}:${page}:${limit}`;

    const cachedData = await getCache(cacheKey);
    if (cachedData) {
      return res.status(200).json({
        success: true,
        ...cachedData,
        fromCache: true
      });
    }

    const whereClause = { isActive: true };
    if (departmentId) {
      whereClause.departmentId = departmentId;
    }

    const offset = (page - 1) * limit;

    const { count, rows: doctors } = await Doctor.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'user',
          attributes: { exclude: ['password'] }
        },
        {
          model: Department,
          as: 'department'
        }
      ],
      limit: parseInt(limit),
      offset,
      order: [['createdAt', 'DESC']]
    });

    const result = {
      data: doctors,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    };

    await setCache(cacheKey, result, CACHE_TTL);

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    logger.error('获取医生列表失败:', error);
    next(error);
  }
};

exports.getDoctorById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const cacheKey = `${CACHE_KEY_PREFIX}detail:${id}`;
    const cachedDoctor = await getCache(cacheKey);

    if (cachedDoctor) {
      return res.status(200).json({
        success: true,
        data: cachedDoctor,
        fromCache: true
      });
    }

    const doctor = await Doctor.findByPk(id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: { exclude: ['password'] }
        },
        {
          model: Department,
          as: 'department'
        }
      ]
    });

    if (!doctor || !doctor.isActive) {
      throw new AppError('医生不存在', 404);
    }

    await setCache(cacheKey, doctor, CACHE_TTL);

    res.status(200).json({
      success: true,
      data: doctor
    });
  } catch (error) {
    logger.error('获取医生详情失败:', error);
    next(error);
  }
};

exports.createDoctor = async (req, res, next) => {
  try {
    const { 
      phone, password, name, 
      departmentId, title, specialty, 
      introduction, consultationFee 
    } = req.body;

    const existingUser = await User.findOne({ where: { phone } });
    if (existingUser) {
      throw new AppError('该手机号已注册', 409);
    }

    const user = await User.create({
      phone,
      password,
      name,
      role: 'doctor'
    });

    const doctor = await Doctor.create({
      userId: user.id,
      departmentId,
      title,
      specialty,
      introduction,
      consultationFee
    });

    await deleteCache(`${CACHE_KEY_PREFIX}*`);

    logger.info(`医生创建成功: ${doctor.id}`);

    res.status(201).json({
      success: true,
      message: '医生创建成功',
      data: doctor
    });
  } catch (error) {
    logger.error('创建医生失败:', error);
    next(error);
  }
};

exports.updateDoctor = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { 
      departmentId, title, specialty, 
      introduction, consultationFee, isActive 
    } = req.body;

    const doctor = await Doctor.findByPk(id);
    if (!doctor) {
      throw new AppError('医生不存在', 404);
    }

    await doctor.update({
      departmentId,
      title,
      specialty,
      introduction,
      consultationFee,
      isActive
    });

    await deleteCache(`${CACHE_KEY_PREFIX}*`);

    logger.info(`医生更新成功: ${doctor.id}`);

    res.status(200).json({
      success: true,
      message: '医生更新成功',
      data: doctor
    });
  } catch (error) {
    logger.error('更新医生失败:', error);
    next(error);
  }
};

exports.deleteDoctor = async (req, res, next) => {
  try {
    const { id } = req.params;

    const doctor = await Doctor.findByPk(id);
    if (!doctor) {
      throw new AppError('医生不存在', 404);
    }

    await doctor.update({ isActive: false });
    await User.update({ isActive: false }, { where: { id: doctor.userId } });

    await deleteCache(`${CACHE_KEY_PREFIX}*`);

    logger.info(`医生停用成功: ${id}`);

    res.status(200).json({
      success: true,
      message: '医生停用成功'
    });
  } catch (error) {
    logger.error('停用医生失败:', error);
    next(error);
  }
};
