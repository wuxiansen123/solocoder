const { sequelize } = require('../config/database');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const { AppError } = require('../middleware');

const {
  Appointment,
  AppointmentStatusHistory,
  AppointmentModificationHistory,
  AppointmentCancellation,
  Schedule,
  Doctor,
  Patient,
  User,
  Department
} = require('../models');

const stateMachine = require('../services/appointmentStateMachine');
const conflictService = require('../services/conflictDetectionService');
const lockService = require('../services/lockService');
const smsService = require('../services/smsService');
const { AppointmentStatus } = require('../services/appointmentStateMachine');

const calculateSlotTime = (startTime, slotNumber, interval) => {
  const [hours, minutes] = startTime.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + (slotNumber - 1) * interval;
  const slotHours = Math.floor(totalMinutes / 60);
  const slotMinutes = totalMinutes % 60;
  return `${String(slotHours).padStart(2, '0')}:${String(slotMinutes).padStart(2, '0')}`;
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

exports.checkConflicts = async (req, res, next) => {
  try {
    const { 
      patientId, 
      doctorId, 
      scheduleId, 
      appointmentDate, 
      appointmentTime,
      excludeAppointmentId 
    } = req.body;

    const options = {
      patientId: patientId || req.user.id,
      doctorId,
      scheduleId,
      appointmentDate,
      appointmentTime,
      excludeAppointmentId
    };

    if (!patientId && req.user.role === 'patient') {
      const patient = await Patient.findOne({ where: { userId: req.user.id } });
      if (patient) {
        options.patientId = patient.id;
      }
    }

    const result = await conflictService.detectConflicts(options);

    let alternatives = [];
    if (result.hasConflict && options.doctorId && options.appointmentDate && options.patientId) {
      alternatives = await conflictService.findAlternativeSlots({
        patientId: options.patientId,
        doctorId: options.doctorId,
        appointmentDate: options.appointmentDate
      });
    }

    res.status(200).json({
      success: true,
      data: {
        ...result,
        alternatives
      }
    });
  } catch (error) {
    logger.error('冲突检测失败:', error);
    next(error);
  }
};

exports.modifyAppointment = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { 
      scheduleId, 
      appointmentDate, 
      appointmentTime,
      symptoms,
      remark,
      reason 
    } = req.body;

    const appointment = await Appointment.findByPk(id, {
      include: [
        {
          model: Schedule,
          as: 'schedule',
          include: [{ model: Doctor, as: 'doctor' }]
        },
        {
          model: Patient,
          as: 'patient',
          include: [{ model: User, as: 'user' }]
        }
      ],
      transaction
    });

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    if (req.user.role === 'patient') {
      if (appointment.patient.userId !== req.user.id) {
        throw new AppError('无权修改此预约', 403);
      }
    }

    if (!stateMachine.isModifiable(appointment.status)) {
      throw new AppError(`当前状态(${stateMachine.getStatusLabel(appointment.status)})无法修改预约`, 400);
    }

    const oldSchedule = appointment.schedule;
    let newSchedule = oldSchedule;
    let newDate = appointment.appointmentDate;
    let newTime = appointment.appointmentTime;

    if (scheduleId && scheduleId !== appointment.scheduleId) {
      newSchedule = await Schedule.findByPk(scheduleId, { transaction });
      if (!newSchedule || newSchedule.status !== 'active') {
        throw new AppError('新排班不存在或不可用', 404);
      }
      newDate = newSchedule.scheduleDate;
    }

    const patientId = appointment.patientId;
    const doctorId = newSchedule.doctorId;

    const validateResult = await lockService.withAppointmentLock(appointment.id, async () => {
      const conflictResult = await conflictService.validateAppointmentModification(
        appointment,
        scheduleId,
        appointmentDate || newDate,
        appointmentTime || newTime
      );

      if (conflictResult.hasConflict) {
        return { hasConflict: true, conflicts: conflictResult.conflicts };
      }

      const updates = {};
      const modifications = [];

      if (scheduleId && scheduleId !== appointment.scheduleId) {
        const nextSlot = await getNextAvailableSlot(newSchedule);
        if (!nextSlot) {
          return { hasConflict: true, conflicts: [{
            type: 'no_slots',
            message: '新排班已满，无法预约'
          }]};
        }

        updates.scheduleId = scheduleId;
        updates.appointmentDate = newSchedule.scheduleDate;
        updates.slotNumber = nextSlot;
        updates.appointmentTime = calculateSlotTime(
          newSchedule.startTime,
          nextSlot,
          newSchedule.slotInterval
        );

        modifications.push({
          field: 'scheduleId',
          oldValue: appointment.scheduleId,
          newValue: scheduleId,
          reason: reason || '修改预约医生/时间段'
        });

        await oldSchedule.increment('availableSlots', { by: 1, transaction });
        await newSchedule.decrement('availableSlots', { by: 1, transaction });
      }

      if (symptoms !== undefined && symptoms !== appointment.symptoms) {
        updates.symptoms = symptoms;
        modifications.push({
          field: 'symptoms',
          oldValue: appointment.symptoms,
          newValue: symptoms,
          reason: reason || '修改症状描述'
        });
      }

      if (remark !== undefined && remark !== appointment.remark) {
        updates.remark = remark;
        modifications.push({
          field: 'remark',
          oldValue: appointment.remark,
          newValue: remark,
          reason: reason || '修改备注信息'
        });
      }

      if (Object.keys(updates).length > 0) {
        await appointment.update(updates, { transaction });

        for (const mod of modifications) {
          await AppointmentModificationHistory.create({
            appointmentId: appointment.id,
            operatorId: req.user.id,
            operatorRole: req.user.role,
            fieldChanged: mod.field,
            oldValue: mod.oldValue,
            newValue: mod.newValue,
            reason: mod.reason
          }, { transaction });
        }
      }

      return { hasConflict: false, success: true };
    });

    if (validateResult.hasConflict) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: '预约修改存在冲突',
        data: {
          conflicts: validateResult.conflicts
        }
      });
    }

    await transaction.commit();

    logger.info(`预约修改成功: ${appointment.id}`);

    const updatedAppointment = await Appointment.findByPk(appointment.id, {
      include: [
        {
          model: Schedule,
          as: 'schedule',
          include: [
            { model: Doctor, as: 'doctor', include: [{ model: User, as: 'user' }] },
            { model: Department, as: 'department' }
          ]
        }
      ]
    });

    res.status(200).json({
      success: true,
      message: '预约修改成功',
      data: updatedAppointment
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('预约修改失败:', error);
    next(error);
  }
};

exports.cancelAppointment = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { reasonCode, reasonDetail } = req.body;

    const appointment = await Appointment.findByPk(id, {
      include: [
        {
          model: Schedule,
          as: 'schedule',
          include: [{ model: Doctor, as: 'doctor', include: [{ model: User, as: 'user' }] }]
        },
        {
          model: Patient,
          as: 'patient',
          include: [{ model: User, as: 'user' }]
        }
      ],
      transaction
    });

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    const isOwner = req.user.role === 'patient' && appointment.patient.userId === req.user.id;
    const isDoctor = req.user.role === 'doctor' && appointment.schedule.doctor.user.id === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isDoctor && !isAdmin) {
      throw new AppError('无权取消此预约', 403);
    }

    if (stateMachine.isTerminalStatus(appointment.status)) {
      throw new AppError(`当前状态(${stateMachine.getStatusLabel(appointment.status)})无法取消`, 400);
    }

    const appointmentDateTime = new Date(`${appointment.appointmentDate}T${appointment.appointmentTime}`);
    if (appointmentDateTime < new Date() && req.user.role === 'patient') {
      throw new AppError('预约时间已过，无法取消', 400);
    }

    const transitionResult = stateMachine.validateTransition(
      appointment.status,
      AppointmentStatus.CANCELLED,
      req.user.role
    );

    if (!transitionResult.valid) {
      throw new AppError(transitionResult.reason, 400);
    }

    await lockService.withAppointmentLock(appointment.id, async () => {
      const oldStatus = appointment.status;
      
      await appointment.update({ status: AppointmentStatus.CANCELLED }, { transaction });

      await AppointmentStatusHistory.create({
        appointmentId: appointment.id,
        oldStatus,
        newStatus: AppointmentStatus.CANCELLED,
        operatorId: req.user.id,
        operatorRole: req.user.role,
        reason: reasonDetail || stateMachine.getCancellationReasonByCode(reasonCode)?.label
      }, { transaction });

      const validReasonCode = reasonCode || (req.user.role === 'patient' 
        ? 'patient_request' 
        : (req.user.role === 'doctor' ? 'doctor_schedule_change' : 'admin_intervention'));

      await AppointmentCancellation.create({
        appointmentId: appointment.id,
        cancellerId: req.user.id,
        cancellerRole: req.user.role,
        reasonCode: validReasonCode,
        reasonDetail
      }, { transaction });

      await appointment.schedule.increment('availableSlots', { by: 1, transaction });
    });

    await transaction.commit();

    try {
      const cancellationInfo = {
        date: appointment.appointmentDate,
        time: appointment.appointmentTime,
        doctorName: appointment.schedule.doctor.user.name,
        reason: reasonDetail || '用户主动取消'
      };

      if (req.user.role === 'patient') {
        logger.info(`发送取消通知给医生: ${appointment.schedule.doctor.user.phone}`);
      } else {
        await smsService.sendAppointmentReminder(
          appointment.patient.user.phone,
          {
            date: appointment.appointmentDate,
            time: appointment.appointmentTime,
            doctorName: appointment.schedule.doctor.user.name
          }
        );
      }
    } catch (notifyError) {
      logger.error('发送取消通知失败:', notifyError);
    }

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

exports.getAppointmentDetail = async (req, res, next) => {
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
                { model: User, as: 'user', attributes: { exclude: ['password'] } },
                { model: Department, as: 'department' }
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
            { model: User, as: 'user', attributes: { exclude: ['password'] } }
          ]
        },
        {
          model: AppointmentStatusHistory,
          as: 'statusHistory',
          order: [['createdAt', 'DESC']]
        },
        {
          model: AppointmentModificationHistory,
          as: 'modificationHistory',
          order: [['createdAt', 'DESC']]
        },
        {
          model: AppointmentCancellation,
          as: 'cancellation'
        }
      ]
    });

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    if (req.user.role === 'patient') {
      if (appointment.patient.userId !== req.user.id) {
        throw new AppError('无权查看此预约', 403);
      }
    }

    if (req.user.role === 'doctor') {
      if (appointment.schedule.doctor.user.id !== req.user.id) {
        throw new AppError('无权查看此预约', 403);
      }
    }

    const availableTransitions = stateMachine.getAvailableTransitions(
      appointment.status,
      req.user.role
    );

    const cancellation = appointment.cancellation ? {
      ...appointment.cancellation.toJSON(),
      reasonLabel: stateMachine.getCancellationReasonByCode(appointment.cancellation.reasonCode)?.label
    } : null;

    res.status(200).json({
      success: true,
      data: {
        ...appointment.toJSON(),
        statusLabel: stateMachine.getStatusLabel(appointment.status),
        availableTransitions,
        cancellation,
        isModifiable: stateMachine.isModifiable(appointment.status),
        isCancellable: stateMachine.isCancellable(appointment.status, req.user.role)
      }
    });
  } catch (error) {
    logger.error('获取预约详情失败:', error);
    next(error);
  }
};

exports.getAppointmentHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const appointment = await Appointment.findByPk(id);

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    if (req.user.role === 'patient') {
      const patient = await Patient.findOne({ where: { userId: req.user.id } });
      if (!patient || patient.id !== appointment.patientId) {
        throw new AppError('无权查看此预约', 403);
      }
    }

    const offset = (page - 1) * limit;

    const { count, rows: statusHistory } = await AppointmentStatusHistory.findAndCountAll({
      where: { appointmentId: id },
      limit: parseInt(limit),
      offset,
      order: [['createdAt', 'DESC']]
    });

    const { count: modCount, rows: modificationHistory } = await AppointmentModificationHistory.findAndCountAll({
      where: { appointmentId: id },
      limit: parseInt(limit),
      offset,
      order: [['createdAt', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        statusHistory: {
          data: statusHistory,
          pagination: {
            total: count,
            page: parseInt(page),
            limit: parseInt(limit)
          }
        },
        modificationHistory: {
          data: modificationHistory,
          pagination: {
            total: modCount,
            page: parseInt(page),
            limit: parseInt(limit)
          }
        }
      }
    });
  } catch (error) {
    logger.error('获取预约历史失败:', error);
    next(error);
  }
};

exports.batchCancelAppointments = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { appointmentIds, reasonCode, reasonDetail } = req.body;

    if (!Array.isArray(appointmentIds) || appointmentIds.length === 0) {
      throw new AppError('请提供要取消的预约ID列表', 400);
    }

    const results = {
      success: [],
      failed: []
    };

    for (const appointmentId of appointmentIds) {
      try {
        const appointment = await Appointment.findByPk(appointmentId, {
          include: [
            { model: Schedule, as: 'schedule' },
            { model: Patient, as: 'patient', include: [{ model: User, as: 'user' }] }
          ],
          transaction
        });

        if (!appointment) {
          results.failed.push({
            id: appointmentId,
            reason: '预约不存在'
          });
          continue;
        }

        if (req.user.role === 'patient') {
          if (appointment.patient.userId !== req.user.id) {
            results.failed.push({
              id: appointmentId,
              reason: '无权取消此预约'
            });
            continue;
          }
        }

        if (stateMachine.isTerminalStatus(appointment.status)) {
          results.failed.push({
            id: appointmentId,
            reason: `状态${stateMachine.getStatusLabel(appointment.status)}无法取消`
          });
          continue;
        }

        const oldStatus = appointment.status;
        await appointment.update({ status: AppointmentStatus.CANCELLED }, { transaction });

        await AppointmentStatusHistory.create({
          appointmentId,
          oldStatus,
          newStatus: AppointmentStatus.CANCELLED,
          operatorId: req.user.id,
          operatorRole: req.user.role,
          reason: reasonDetail || '批量取消'
        }, { transaction });

        const validReasonCode = reasonCode || (req.user.role === 'patient' ? 'patient_request' : 'admin_intervention');
        
        await AppointmentCancellation.create({
          appointmentId,
          cancellerId: req.user.id,
          cancellerRole: req.user.role,
          reasonCode: validReasonCode,
          reasonDetail
        }, { transaction });

        await appointment.schedule.increment('availableSlots', { by: 1, transaction });

        results.success.push({
          id: appointmentId,
          message: '取消成功'
        });
      } catch (error) {
        logger.error(`批量取消预约失败: ${appointmentId}`, error);
        results.failed.push({
          id: appointmentId,
          reason: error.message
        });
      }
    }

    await transaction.commit();

    logger.info(`批量取消完成: 成功 ${results.success.length}, 失败 ${results.failed.length}`);

    res.status(200).json({
      success: true,
      message: `批量取消完成，成功 ${results.success.length} 个，失败 ${results.failed.length} 个`,
      data: results
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('批量取消预约失败:', error);
    next(error);
  }
};

exports.updateAppointmentStatus = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    const appointment = await Appointment.findByPk(id, {
      include: [
        { model: Schedule, as: 'schedule' },
        { model: Patient, as: 'patient' }
      ],
      transaction
    });

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    const transitionResult = stateMachine.validateTransition(
      appointment.status,
      status,
      req.user.role
    );

    if (!transitionResult.valid) {
      throw new AppError(transitionResult.reason, 400);
    }

    const oldStatus = appointment.status;

    await appointment.update({ status }, { transaction });

    await AppointmentStatusHistory.create({
      appointmentId: id,
      oldStatus,
      newStatus: status,
      operatorId: req.user.id,
      operatorRole: req.user.role,
      reason
    }, { transaction });

    if (status === AppointmentStatus.CANCELLED) {
      await appointment.schedule.increment('availableSlots', { by: 1, transaction });
    }

    if (oldStatus === AppointmentStatus.CANCELLED && status !== AppointmentStatus.CANCELLED) {
      await appointment.schedule.decrement('availableSlots', { by: 1, transaction });
    }

    await transaction.commit();

    logger.info(`预约状态更新: ${id} ${oldStatus} -> ${status}`);

    res.status(200).json({
      success: true,
      message: '状态更新成功',
      data: {
        oldStatus,
        newStatus: status,
        oldStatusLabel: stateMachine.getStatusLabel(oldStatus),
        newStatusLabel: stateMachine.getStatusLabel(status)
      }
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('更新预约状态失败:', error);
    next(error);
  }
};

exports.getCancellationReasons = async (req, res, next) => {
  try {
    const reasons = stateMachine.getAllCancellationReasons(req.user.role);

    res.status(200).json({
      success: true,
      data: reasons
    });
  } catch (error) {
    logger.error('获取取消原因列表失败:', error);
    next(error);
  }
};

exports.getAppointmentStateInfo = async (req, res, next) => {
  try {
    const { id } = req.params;

    const appointment = await Appointment.findByPk(id);

    if (!appointment) {
      throw new AppError('预约不存在', 404);
    }

    const availableTransitions = stateMachine.getAvailableTransitions(
      appointment.status,
      req.user.role
    );

    res.status(200).json({
      success: true,
      data: {
        currentStatus: appointment.status,
        currentStatusLabel: stateMachine.getStatusLabel(appointment.status),
        availableTransitions,
        isTerminal: stateMachine.isTerminalStatus(appointment.status),
        isModifiable: stateMachine.isModifiable(appointment.status),
        isCancellable: stateMachine.isCancellable(appointment.status, req.user.role)
      }
    });
  } catch (error) {
    logger.error('获取预约状态信息失败:', error);
    next(error);
  }
};
