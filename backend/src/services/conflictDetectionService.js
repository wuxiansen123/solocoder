const { Op } = require('sequelize');
const logger = require('../utils/logger');
const { Appointment, Schedule, Doctor, Patient } = require('../models');
const { AppointmentStatus } = require('./appointmentStateMachine');

const ConflictTypes = {
  PATIENT_TIME_CONFLICT: 'patient_time',
  DOCTOR_TIME_CONFLICT: 'doctor_time',
  NO_SLOTS_AVAILABLE: 'no_slots',
  DATE_DUPLICATE: 'date_duplicate',
  SCHEDULE_NOT_ACTIVE: 'schedule_inactive',
  APPOINTMENT_PAST: 'appointment_past'
};

const ConflictMessages = {
  [ConflictTypes.PATIENT_TIME_CONFLICT]: '您在该时间段已有其他预约',
  [ConflictTypes.DOCTOR_TIME_CONFLICT]: '该医生在该时间段已有预约',
  [ConflictTypes.NO_SLOTS_AVAILABLE]: '该排班已无可用号源',
  [ConflictTypes.DATE_DUPLICATE]: '您在该日期已有预约，每人每天最多预约一次',
  [ConflictTypes.SCHEDULE_NOT_ACTIVE]: '该排班已取消或不可用',
  [ConflictTypes.APPOINTMENT_PAST]: '预约时间已过，无法修改或预约'
};

class ConflictDetectionService {
  constructor() {
    this.conflictTypes = ConflictTypes;
  }

  async detectConflicts(options) {
    const startTime = Date.now();
    const conflicts = [];

    try {
      const { 
        patientId, 
        doctorId, 
        scheduleId, 
        appointmentDate, 
        appointmentTime,
        excludeAppointmentId = null 
      } = options;

      if (!patientId && !doctorId && !scheduleId) {
        return {
          hasConflict: false,
          conflicts: [],
          duration: 0
        };
      }

      if (appointmentDate && appointmentTime) {
        const isPast = await this._isTimePast(appointmentDate, appointmentTime);
        if (isPast) {
          conflicts.push({
            type: ConflictTypes.APPOINTMENT_PAST,
            message: ConflictMessages[ConflictTypes.APPOINTMENT_PAST],
            severity: 'error'
          });
        }
      }

      if (scheduleId) {
        const scheduleConflict = await this._checkScheduleAvailability(scheduleId);
        if (scheduleConflict) {
          conflicts.push(scheduleConflict);
        }
      }

      if (patientId && appointmentDate) {
        const dateConflict = await this._checkPatientDateDuplicate(
          patientId, 
          appointmentDate, 
          excludeAppointmentId
        );
        if (dateConflict) {
          conflicts.push(dateConflict);
        }
      }

      if (patientId && appointmentDate && appointmentTime) {
        const timeConflict = await this._checkPatientTimeConflict(
          patientId, 
          appointmentDate, 
          appointmentTime,
          excludeAppointmentId
        );
        if (timeConflict) {
          conflicts.push(timeConflict);
        }
      }

      if (doctorId && appointmentDate && appointmentTime) {
        const doctorConflict = await this._checkDoctorTimeConflict(
          doctorId, 
          appointmentDate, 
          appointmentTime,
          excludeAppointmentId
        );
        if (doctorConflict) {
          conflicts.push(doctorConflict);
        }
      }

      const duration = Date.now() - startTime;
      
      logger.info(`冲突检测完成，耗时: ${duration}ms，冲突数: ${conflicts.length}`);

      return {
        hasConflict: conflicts.length > 0,
        conflicts,
        duration
      };
    } catch (error) {
      logger.error('冲突检测失败:', error);
      throw error;
    }
  }

  async _isTimePast(date, time) {
    const appointmentDateTime = new Date(`${date}T${time}`);
    return appointmentDateTime < new Date();
  }

  async _checkScheduleAvailability(scheduleId) {
    const schedule = await Schedule.findByPk(scheduleId);
    
    if (!schedule) {
      return {
        type: ConflictTypes.SCHEDULE_NOT_ACTIVE,
        message: '排班不存在',
        severity: 'error'
      };
    }

    if (schedule.status !== 'active') {
      return {
        type: ConflictTypes.SCHEDULE_NOT_ACTIVE,
        message: ConflictMessages[ConflictTypes.SCHEDULE_NOT_ACTIVE],
        severity: 'error'
      };
    }

    if (schedule.availableSlots <= 0) {
      return {
        type: ConflictTypes.NO_SLOTS_AVAILABLE,
        message: ConflictMessages[ConflictTypes.NO_SLOTS_AVAILABLE],
        severity: 'error',
        details: {
          maxSlots: schedule.maxSlots,
          availableSlots: schedule.availableSlots
        }
      };
    }

    return null;
  }

  async _checkPatientDateDuplicate(patientId, appointmentDate, excludeAppointmentId) {
    const whereClause = {
      patientId,
      appointmentDate,
      status: {
        [Op.in]: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]
      }
    };

    if (excludeAppointmentId) {
      whereClause.id = { [Op.ne]: excludeAppointmentId };
    }

    const count = await Appointment.count({ where: whereClause });

    if (count > 0) {
      return {
        type: ConflictTypes.DATE_DUPLICATE,
        message: ConflictMessages[ConflictTypes.DATE_DUPLICATE],
        severity: 'warning'
      };
    }

    return null;
  }

  async _checkPatientTimeConflict(patientId, appointmentDate, appointmentTime, excludeAppointmentId) {
    const appointments = await Appointment.findAll({
      where: {
        patientId,
        appointmentDate,
        status: {
          [Op.in]: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]
        },
        id: excludeAppointmentId ? { [Op.ne]: excludeAppointmentId } : undefined
      },
      include: [{
        model: Schedule,
        as: 'schedule',
        attributes: ['slotInterval']
      }]
    });

    for (const appt of appointments) {
      const hasTimeConflict = this._isTimeOverlapping(
        appt.appointmentTime,
        appointmentTime,
        appt.schedule?.slotInterval || 15
      );

      if (hasTimeConflict) {
        return {
          type: ConflictTypes.PATIENT_TIME_CONFLICT,
          message: ConflictMessages[ConflictTypes.PATIENT_TIME_CONFLICT],
          severity: 'error',
          details: {
            conflictingAppointmentId: appt.id,
            conflictingTime: appt.appointmentTime
          }
        };
      }
    }

    return null;
  }

  async _checkDoctorTimeConflict(doctorId, appointmentDate, appointmentTime, excludeAppointmentId) {
    const scheduleWhere = {
      doctorId,
      scheduleDate: appointmentDate,
      status: 'active'
    };

    const appointments = await Appointment.findAll({
      include: [{
        model: Schedule,
        as: 'schedule',
        where: scheduleWhere,
        required: true,
        attributes: ['slotInterval']
      }],
      where: {
        status: {
          [Op.in]: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]
        },
        id: excludeAppointmentId ? { [Op.ne]: excludeAppointmentId } : undefined,
        appointmentDate
      }
    });

    for (const appt of appointments) {
      const hasTimeConflict = this._isTimeOverlapping(
        appt.appointmentTime,
        appointmentTime,
        appt.schedule?.slotInterval || 15
      );

      if (hasTimeConflict) {
        return {
          type: ConflictTypes.DOCTOR_TIME_CONFLICT,
          message: ConflictMessages[ConflictTypes.DOCTOR_TIME_CONFLICT],
          severity: 'error',
          details: {
            conflictingAppointmentId: appt.id,
            conflictingTime: appt.appointmentTime
          }
        };
      }
    }

    return null;
  }

  _isTimeOverlapping(time1, time2, intervalMinutes = 15) {
    const toMinutes = (time) => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };

    const start1 = toMinutes(time1);
    const end1 = start1 + intervalMinutes;
    const start2 = toMinutes(time2);
    const end2 = start2 + intervalMinutes;

    return (start1 < end2 && end1 > start2);
  }

  async findAlternativeSlots(options) {
    const { 
      patientId, 
      doctorId, 
      appointmentDate,
      daysToCheck = 7,
      slotsPerDay = 5
    } = options;

    const alternatives = [];

    try {
      for (let i = 0; i < daysToCheck; i++) {
        const checkDate = new Date(appointmentDate);
        checkDate.setDate(checkDate.getDate() + i);
        const dateStr = checkDate.toISOString().split('T')[0];

        if (i === 0) continue;

        const schedules = await Schedule.findAll({
          where: {
            doctorId,
            scheduleDate: dateStr,
            status: 'active',
            availableSlots: { [Op.gt]: 0 }
          },
          order: [['startTime', 'ASC']],
          limit: 2
        });

        for (const schedule of schedules) {
          const timeSlots = this._generateAvailableTimeSlots(schedule, slotsPerDay);
          
          for (const slot of timeSlots) {
            const conflictResult = await this.detectConflicts({
              patientId,
              doctorId,
              scheduleId: schedule.id,
              appointmentDate: dateStr,
              appointmentTime: slot.time
            });

            if (!conflictResult.hasConflict) {
              alternatives.push({
                date: dateStr,
                time: slot.time,
                scheduleId: schedule.id,
                slotNumber: slot.slotNumber
              });

              if (alternatives.length >= 5) {
                break;
              }
            }
          }
        }

        if (alternatives.length >= 5) {
          break;
        }
      }

      return alternatives;
    } catch (error) {
      logger.error('查找替代时间段失败:', error);
      return alternatives;
    }
  }

  _generateAvailableTimeSlots(schedule, limit = 5) {
    const slots = [];
    const [startHours, startMinutes] = schedule.startTime.split(':').map(Number);
    const totalMinutes = startHours * 60 + startMinutes;

    for (let i = 0; i < limit && i < schedule.maxSlots; i++) {
      const slotMinutes = totalMinutes + i * schedule.slotInterval;
      const hours = Math.floor(slotMinutes / 60);
      const minutes = slotMinutes % 60;
      
      slots.push({
        time: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
        slotNumber: i + 1
      });
    }

    return slots;
  }

  async validateAppointmentModification(appointment, newScheduleId, newDate, newTime) {
    const currentSchedule = await Schedule.findByPk(appointment.scheduleId);
    
    if (!currentSchedule) {
      throw new Error('原排班不存在');
    }

    const patient = await Patient.findOne({ 
      where: { userId: appointment.patientId } 
    });

    let newSchedule = currentSchedule;
    if (newScheduleId && newScheduleId !== appointment.scheduleId) {
      newSchedule = await Schedule.findByPk(newScheduleId);
      if (!newSchedule) {
        throw new Error('新排班不存在');
      }
    }

    const detectOptions = {
      patientId: appointment.patientId,
      doctorId: newSchedule.doctorId,
      scheduleId: newSchedule.id,
      appointmentDate: newDate || appointment.appointmentDate,
      appointmentTime: newTime || appointment.appointmentTime,
      excludeAppointmentId: appointment.id
    };

    return await this.detectConflicts(detectOptions);
  }
}

module.exports = new ConflictDetectionService();
module.exports.ConflictTypes = ConflictTypes;
