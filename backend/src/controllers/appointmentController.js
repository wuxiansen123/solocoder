const { Appointment, Patient, Schedule, Doctor, Department, User } = require('../models');
const { AppError } = require('../middleware');
const logger = require('../utils/logger');
const { sequelize } = require('../config/database');
const { Op } = require('sequelize');
const moment = require('moment');
const reminderService = require('../services/reminderService');

exports.getMyAppointments = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    
    const patient = await Patient.findOne({ where: { userId: req.user.id } });
    if (!patient) {
      throw new AppError('患者档案不存在，请先完善个人信息', 404);
    }

    const whereClause = { patientId: patient.id };
    if (status) {
      whereClause.status = status;
    }

    const offset = (page - 1) * limit;

    const { count, rows: appointments } = await Appointment.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: Schedule,
          as: 'schedule',
          include: [
            {
              model: Doctor,
              as: 'doctor',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: { exclude: ['password'] }
                }
              ]
            },
            {
              model: Department,
              as: 'department'
            }
          ]
        }
      ],
      limit: parseInt(limit),
      offset,
      order: [
        ['appointmentDate', 'DESC'],
        ['appointmentTime', 'DESC']
      ]
    });

    res.status(200).json({
      success: true,
      data: appointments,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    logger.error('获取我的预约失败:', error);
    next(error);
  }
};

exports.getDoctorAppointments = async (req, res, next) => {
  try {
    const { status, date, page = 1, limit = 10 } = req.query;
    
    const doctor = await Doctor.findOne({ where: { userId: req.user.id } });
    if (!doctor) {
      throw new AppError('医生档案不存在', 404);
    }

    const scheduleWhereClause = { doctorId: doctor.id };
    const appointmentWhereClause = {};

    if (status) {
      appointmentWhereClause.status = status;
    }
    if (date) {
      appointmentWhereClause.appointmentDate = date;
    }

    const offset = (page - 1) * limit;

    const { count, rows: appointments } = await Appointment.findAndCountAll({
      where: appointmentWhereClause,
      include: [
        {
          model: Schedule,
          as: 'schedule',
          where: scheduleWhereClause,
          include: [
            {
              model: Department,
              as: 'department'
            }
          ]
        },
        {
          model: Patient,
          as: 'patient',
          include: [
            {
              model: User,
              as: 'user',
              attributes: { exclude: ['password'] }
            }
          ]
        }
      ],
      limit: parseInt(limit),
      offset,
      order: [
        ['appointmentDate', 'DESC'],
        ['appointmentTime', 'DESC']
      ]
    });

    res.status(200).json({
      success: true,
      data: appointments,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    logger.error('获取医生预约失败:', error);
    next(error);
  }
};

exports.getAppointmentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const appointment = await Appointment.findByPk(id, {
      include: [
        {
          model: Schedule,
          as: 'schedule',
          include: [
            {
              model: Doctor,
              as: 'doctor',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: { exclude: ['password'] }
                }
              ]
            },
            {
              model: Department,
              as: 'department'
            }
          ]
        },
        {
          model: Patient,
          as: 'patient',
          include: [
            {
              model: User,
              as: 'user',
              attributes: { exclude: ['password'] }
            }
          ]
        }
      ]
    });

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    res.status(200).json({
      success: true,
      data: appointment
    });
  } catch (error) {
    logger.error('获取预约详情失败:', error);
    next(error);
  }
};

const getNextAvailableSlot = async (schedule) => {
  const takenSlots = await Appointment.findAll({
    where: {
      scheduleId: schedule.id,
      status: { [Op.ne]: 'cancelled' }
    },
    attributes: ['slotNumber'],
    order: [['slotNumber', 'ASC']]
  });

  const takenSlotNumbers = takenSlots.map(a => a.slotNumber);
  
  for (let slot = 1; slot <= schedule.maxSlots; slot++) {
    if (!takenSlotNumbers.includes(slot)) {
      return slot;
    }
  }

  return null;
};

const calculateSlotTime = (startTime, slotNumber, interval) => {
  const [hours, minutes] = startTime.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + (slotNumber - 1) * interval;
  const slotHours = Math.floor(totalMinutes / 60);
  const slotMinutes = totalMinutes % 60;
  return `${String(slotHours).padStart(2, '0')}:${String(slotMinutes).padStart(2, '0')}`;
};

exports.createAppointment = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { scheduleId, symptoms, remark } = req.validatedData;

    const patient = await Patient.findOne({ 
      where: { userId: req.user.id }, 
      transaction 
    });
    
    if (!patient) {
      throw new AppError('患者档案不存在，请先完善个人信息', 404);
    }

    const schedule = await Schedule.findOne({
      where: {
        id: scheduleId,
        status: 'active',
        availableSlots: { [Op.gt]: 0 }
      },
      transaction
    });

    if (!schedule) {
      throw new AppError('排班不存在或已无号源', 404);
    }

    const existingAppointment = await Appointment.findOne({
      where: {
        patientId: patient.id,
        appointmentDate: schedule.scheduleDate,
        status: { [Op.in]: ['pending', 'confirmed'] }
      },
      transaction
    });

    if (existingAppointment) {
      throw new AppError('您在该日期已有预约，请勿重复预约', 409);
    }

    const nextSlot = await getNextAvailableSlot(schedule);
    if (!nextSlot) {
      throw new AppError('该排班已满', 409);
    }

    const appointmentTime = calculateSlotTime(
      schedule.startTime,
      nextSlot,
      schedule.slotInterval
    );

    const appointment = await Appointment.create({
      patientId: patient.id,
      scheduleId,
      appointmentDate: schedule.scheduleDate,
      appointmentTime,
      slotNumber: nextSlot,
      status: 'pending',
      symptoms,
      remark
    }, { transaction });

    await schedule.decrement('availableSlots', { by: 1, transaction });

    await transaction.commit();

    try {
      await reminderService.sendSuccessReminder(appointment.id);
    } catch (reminderError) {
      logger.error('发送预约提醒失败:', reminderError);
    }

    logger.info(`预约创建成功: ${appointment.id}`);

    res.status(201).json({
      success: true,
      message: '预约成功',
      data: appointment
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('创建预约失败:', error);
    next(error);
  }
};

exports.updateAppointmentStatus = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { status } = req.validatedData;

    const appointment = await Appointment.findByPk(id, {
      include: [{ model: Schedule, as: 'schedule' }],
      transaction
    });

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    const oldStatus = appointment.status;

    if (status === 'cancelled' && oldStatus !== 'cancelled') {
      await appointment.schedule.increment('availableSlots', { by: 1, transaction });
    } else if (oldStatus === 'cancelled' && status !== 'cancelled') {
      if (appointment.schedule.availableSlots <= 0) {
        throw new AppError('该排班已满，无法恢复预约', 409);
      }
      await appointment.schedule.decrement('availableSlots', { by: 1, transaction });
    }

    await appointment.update({ status }, { transaction });

    await transaction.commit();

    logger.info(`预约状态更新成功: ${appointment.id} -> ${status}`);

    res.status(200).json({
      success: true,
      message: '预约状态更新成功',
      data: appointment
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('更新预约状态失败:', error);
    next(error);
  }
};

exports.cancelAppointment = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;

    const patient = await Patient.findOne({ 
      where: { userId: req.user.id }, 
      transaction 
    });

    if (!patient) {
      throw new AppError('患者档案不存在', 404);
    }

    const appointment = await Appointment.findOne({
      where: { 
        id, 
        patientId: patient.id 
      },
      include: [{ model: Schedule, as: 'schedule' }],
      transaction
    });

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    if (appointment.status === 'cancelled') {
      throw new AppError('该预约已取消', 400);
    }

    if (appointment.status === 'completed') {
      throw new AppError('已完成的预约无法取消', 400);
    }

    const appointmentDateTime = moment(`${appointment.appointmentDate} ${appointment.appointmentTime}`);
    if (appointmentDateTime.isBefore(moment())) {
      throw new AppError('已过就诊时间，无法取消', 400);
    }

    await appointment.update({ status: 'cancelled' }, { transaction });
    await appointment.schedule.increment('availableSlots', { by: 1, transaction });

    await transaction.commit();

    logger.info(`预约取消成功: ${appointment.id}`);

    res.status(200).json({
      success: true,
      message: '预约取消成功'
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('取消预约失败:', error);
    next(error);
  }
};

exports.getAllAppointments = async (req, res, next) => {
  try {
    const { status, date, doctorId, departmentId, page = 1, limit = 10 } = req.query;

    const whereClause = {};
    const scheduleWhereClause = {};

    if (status) {
      whereClause.status = status;
    }
    if (date) {
      whereClause.appointmentDate = date;
    }
    if (doctorId) {
      scheduleWhereClause.doctorId = doctorId;
    }
    if (departmentId) {
      scheduleWhereClause.departmentId = departmentId;
    }

    const offset = (page - 1) * limit;

    const includeSchedule = {
      model: Schedule,
      as: 'schedule',
      include: [
        {
          model: Doctor,
          as: 'doctor',
          include: [
            {
              model: User,
              as: 'user',
              attributes: { exclude: ['password'] }
            }
          ]
        },
        {
          model: Department,
          as: 'department'
        }
      ]
    };

    if (Object.keys(scheduleWhereClause).length > 0) {
      includeSchedule.where = scheduleWhereClause;
    }

    const { count, rows: appointments } = await Appointment.findAndCountAll({
      where: whereClause,
      include: [
        includeSchedule,
        {
          model: Patient,
          as: 'patient',
          include: [
            {
              model: User,
              as: 'user',
              attributes: { exclude: ['password'] }
            }
          ]
        }
      ],
      limit: parseInt(limit),
      offset,
      order: [
        ['appointmentDate', 'DESC'],
        ['appointmentTime', 'DESC']
      ]
    });

    res.status(200).json({
      success: true,
      data: appointments,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    logger.error('获取所有预约失败:', error);
    next(error);
  }
};
