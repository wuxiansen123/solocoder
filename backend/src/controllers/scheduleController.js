const { Schedule, Doctor, Department, User, Appointment } = require('../models');
const { AppError } = require('../middleware');
const logger = require('../utils/logger');
const { sequelize } = require('../config/database');
const { Op } = require('sequelize');
const moment = require('moment');

exports.getDoctorSchedules = async (req, res, next) => {
  try {
    const { doctorId, date, startDate, endDate } = req.query;
    const whereClause = { status: 'active' };

    if (doctorId) {
      whereClause.doctorId = doctorId;
    }

    if (date) {
      whereClause.scheduleDate = date;
    } else if (startDate && endDate) {
      whereClause.scheduleDate = {
        [Op.between]: [startDate, endDate]
      };
    } else {
      whereClause.scheduleDate = {
        [Op.gte]: moment().format('YYYY-MM-DD')
      };
    }

    const schedules = await Schedule.findAll({
      where: whereClause,
      include: [
        {
          model: Doctor,
          as: 'doctor',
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
        },
        {
          model: Department,
          as: 'department'
        }
      ],
      order: [
        ['scheduleDate', 'ASC'],
        ['startTime', 'ASC']
      ]
    });

    res.status(200).json({
      success: true,
      data: schedules
    });
  } catch (error) {
    logger.error('获取排班列表失败:', error);
    next(error);
  }
};

exports.getScheduleById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const schedule = await Schedule.findByPk(id, {
      include: [
        {
          model: Doctor,
          as: 'doctor',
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
        },
        {
          model: Department,
          as: 'department'
        }
      ]
    });

    if (!schedule || schedule.status === 'cancelled') {
      throw new AppError('排班不存在或已取消', 404);
    }

    res.status(200).json({
      success: true,
      data: schedule
    });
  } catch (error) {
    logger.error('获取排班详情失败:', error);
    next(error);
  }
};

const checkScheduleConflict = async (doctorId, scheduleDate, startTime, endTime, excludeId = null) => {
  const whereClause = {
    doctorId,
    scheduleDate,
    status: 'active',
    [Op.or]: [
      {
        startTime: { [Op.lt]: endTime },
        endTime: { [Op.gt]: startTime }
      }
    ]
  };

  if (excludeId) {
    whereClause.id = { [Op.ne]: excludeId };
  }

  const conflicts = await Schedule.count({ where: whereClause });
  return conflicts > 0;
};

exports.createSchedule = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { doctorId, departmentId, scheduleDate, startTime, endTime, maxSlots, slotInterval } = req.validatedData;

    const doctor = await Doctor.findByPk(doctorId, { transaction });
    if (!doctor || !doctor.isActive) {
      throw new AppError('医生不存在或已停用', 404);
    }

    const hasConflict = await checkScheduleConflict(doctorId, scheduleDate, startTime, endTime);
    if (hasConflict) {
      throw new AppError('该时间段已有排班，存在冲突', 409);
    }

    const schedule = await Schedule.create({
      doctorId,
      departmentId,
      scheduleDate,
      startTime,
      endTime,
      maxSlots,
      availableSlots: maxSlots,
      slotInterval
    }, { transaction });

    await transaction.commit();

    logger.info(`排班创建成功: ${schedule.id}`);

    res.status(201).json({
      success: true,
      message: '排班创建成功',
      data: schedule
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('创建排班失败:', error);
    next(error);
  }
};

exports.createBatchSchedules = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { schedules } = req.body;

    if (!Array.isArray(schedules) || schedules.length === 0) {
      throw new AppError('请提供排班数据', 400);
    }

    const createdSchedules = [];
    const errors = [];

    for (const item of schedules) {
      try {
        const { doctorId, departmentId, scheduleDate, startTime, endTime, maxSlots, slotInterval } = item;

        const doctor = await Doctor.findByPk(doctorId, { transaction });
        if (!doctor || !doctor.isActive) {
          errors.push({ scheduleDate, startTime, message: '医生不存在或已停用' });
          continue;
        }

        const hasConflict = await checkScheduleConflict(doctorId, scheduleDate, startTime, endTime);
        if (hasConflict) {
          errors.push({ scheduleDate, startTime, message: '时间冲突' });
          continue;
        }

        const schedule = await Schedule.create({
          doctorId,
          departmentId,
          scheduleDate,
          startTime,
          endTime,
          maxSlots,
          availableSlots: maxSlots,
          slotInterval
        }, { transaction });

        createdSchedules.push(schedule);
      } catch (err) {
        errors.push({ ...item, message: err.message });
      }
    }

    await transaction.commit();

    logger.info(`批量排班创建成功: ${createdSchedules.length} 条`);

    res.status(201).json({
      success: true,
      message: `成功创建 ${createdSchedules.length} 条排班`,
      data: {
        created: createdSchedules,
        errors
      }
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('批量创建排班失败:', error);
    next(error);
  }
};

exports.updateSchedule = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { doctorId, departmentId, scheduleDate, startTime, endTime, maxSlots, slotInterval, status } = req.body;

    const schedule = await Schedule.findByPk(id, { transaction });
    if (!schedule) {
      throw new AppError('排班不存在', 404);
    }

    if (scheduleDate && startTime && endTime) {
      const hasConflict = await checkScheduleConflict(
        doctorId || schedule.doctorId,
        scheduleDate || schedule.scheduleDate,
        startTime,
        endTime,
        id
      );

      if (hasConflict) {
        throw new AppError('该时间段已有排班，存在冲突', 409);
      }
    }

    if (status === 'cancelled') {
      const pendingAppointments = await Appointment.count({
        where: {
          scheduleId: id,
          status: { [Op.in]: ['pending', 'confirmed'] }
        },
        transaction
      });

      if (pendingAppointments > 0) {
        throw new AppError('该排班下还有未处理的预约，无法取消', 400);
      }
    }

    await schedule.update({
      doctorId,
      departmentId,
      scheduleDate,
      startTime,
      endTime,
      maxSlots,
      availableSlots: maxSlots ? maxSlots : schedule.availableSlots,
      slotInterval,
      status
    }, { transaction });

    await transaction.commit();

    logger.info(`排班更新成功: ${schedule.id}`);

    res.status(200).json({
      success: true,
      message: '排班更新成功',
      data: schedule
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('更新排班失败:', error);
    next(error);
  }
};

exports.deleteSchedule = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;

    const schedule = await Schedule.findByPk(id, { transaction });
    if (!schedule) {
      throw new AppError('排班不存在', 404);
    }

    const pendingAppointments = await Appointment.count({
      where: {
        scheduleId: id,
        status: { [Op.in]: ['pending', 'confirmed'] }
      },
      transaction
    });

    if (pendingAppointments > 0) {
      throw new AppError('该排班下还有未处理的预约，无法删除', 400);
    }

    await schedule.update({ status: 'cancelled' }, { transaction });

    await transaction.commit();

    logger.info(`排班取消成功: ${id}`);

    res.status(200).json({
      success: true,
      message: '排班取消成功'
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('取消排班失败:', error);
    next(error);
  }
};

exports.getScheduleAppointments = async (req, res, next) => {
  try {
    const { id } = req.params;

    const appointments = await Appointment.findAll({
      where: { scheduleId: id },
      order: [['appointmentTime', 'ASC']]
    });

    res.status(200).json({
      success: true,
      data: appointments
    });
  } catch (error) {
    logger.error('获取排班预约列表失败:', error);
    next(error);
  }
};
