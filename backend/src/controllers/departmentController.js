const { Department, Doctor, User } = require('../models');
const { AppError } = require('../middleware');
const logger = require('../utils/logger');
const { getCache, setCache, deleteCache } = require('../config/redis');

const CACHE_KEY = 'departments:all';
const CACHE_TTL = 3600;

exports.getAllDepartments = async (req, res, next) => {
  try {
    const cachedDepartments = await getCache(CACHE_KEY);
    if (cachedDepartments) {
      return res.status(200).json({
        success: true,
        data: cachedDepartments,
        fromCache: true
      });
    }

    const departments = await Department.findAll({
      where: { isActive: true },
      order: [['createdAt', 'ASC']]
    });

    await setCache(CACHE_KEY, departments, CACHE_TTL);

    res.status(200).json({
      success: true,
      data: departments
    });
  } catch (error) {
    logger.error('获取科室列表失败:', error);
    next(error);
  }
};

exports.getDepartmentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const department = await Department.findByPk(id);

    if (!department || !department.isActive) {
      throw new AppError('科室不存在', 404);
    }

    res.status(200).json({
      success: true,
      data: department
    });
  } catch (error) {
    logger.error('获取科室详情失败:', error);
    next(error);
  }
};

exports.getDepartmentDoctors = async (req, res, next) => {
  try {
    const { id } = req.params;

    const doctors = await Doctor.findAll({
      where: { 
        departmentId: id,
        isActive: true
      },
      include: [{
        model: User,
        as: 'user',
        attributes: { exclude: ['password'] }
      }],
      order: [['createdAt', 'ASC']]
    });

    res.status(200).json({
      success: true,
      data: doctors
    });
  } catch (error) {
    logger.error('获取科室医生列表失败:', error);
    next(error);
  }
};

exports.createDepartment = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    const existingDepartment = await Department.findOne({ where: { name } });
    if (existingDepartment) {
      throw new AppError('科室名称已存在', 409);
    }

    const department = await Department.create({
      name,
      description
    });

    await deleteCache(CACHE_KEY);

    logger.info(`科室创建成功: ${department.id}`);

    res.status(201).json({
      success: true,
      message: '科室创建成功',
      data: department
    });
  } catch (error) {
    logger.error('创建科室失败:', error);
    next(error);
  }
};

exports.updateDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, isActive } = req.body;

    const department = await Department.findByPk(id);
    if (!department) {
      throw new AppError('科室不存在', 404);
    }

    if (name && name !== department.name) {
      const existingDepartment = await Department.findOne({ where: { name } });
      if (existingDepartment) {
        throw new AppError('科室名称已存在', 409);
      }
    }

    await department.update({
      name,
      description,
      isActive
    });

    await deleteCache(CACHE_KEY);

    logger.info(`科室更新成功: ${department.id}`);

    res.status(200).json({
      success: true,
      message: '科室更新成功',
      data: department
    });
  } catch (error) {
    logger.error('更新科室失败:', error);
    next(error);
  }
};

exports.deleteDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;

    const department = await Department.findByPk(id);
    if (!department) {
      throw new AppError('科室不存在', 404);
    }

    const doctorCount = await Doctor.count({ where: { departmentId: id, isActive: true } });
    if (doctorCount > 0) {
      throw new AppError('该科室下还有在职医生，无法删除', 400);
    }

    await department.destroy();

    await deleteCache(CACHE_KEY);

    logger.info(`科室删除成功: ${id}`);

    res.status(200).json({
      success: true,
      message: '科室删除成功'
    });
  } catch (error) {
    logger.error('删除科室失败:', error);
    next(error);
  }
};
