const Joi = require('joi');
const logger = require('../utils/logger');

const schemas = {
  register: Joi.object({
    phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required().messages({
      'string.pattern.base': '请输入有效的手机号'
    }),
    password: Joi.string().min(6).max(30).required(),
    name: Joi.string().min(1).max(50).required(),
    code: Joi.string().length(6).required()
  }),

  login: Joi.object({
    phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required().messages({
      'string.pattern.base': '请输入有效的手机号'
    }),
    password: Joi.string().required()
  }),

  sendCode: Joi.object({
    phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required().messages({
      'string.pattern.base': '请输入有效的手机号'
    }),
    type: Joi.string().valid('register', 'login', 'reset').default('login')
  }),

  createSchedule: Joi.object({
    doctorId: Joi.number().integer().positive().required(),
    departmentId: Joi.number().integer().positive().required(),
    scheduleDate: Joi.date().iso().required(),
    startTime: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/).required(),
    endTime: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/).required(),
    maxSlots: Joi.number().integer().positive().default(20),
    slotInterval: Joi.number().integer().positive().default(15)
  }),

  createAppointment: Joi.object({
    scheduleId: Joi.number().integer().positive().required(),
    symptoms: Joi.string().allow(''),
    remark: Joi.string().allow('')
  }),

  updateAppointmentStatus: Joi.object({
    status: Joi.string().valid('pending', 'confirmed', 'cancelled', 'completed', 'no_show').required()
  }),

  patientProfile: Joi.object({
    idCard: Joi.string().pattern(/^[1-9]\d{5}(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/).required().messages({
      'string.pattern.base': '请输入有效的身份证号'
    }),
    gender: Joi.string().valid('male', 'female', 'other').required(),
    birthday: Joi.date().iso().required(),
    address: Joi.string().allow(''),
    emergencyContact: Joi.string().allow(''),
    emergencyPhone: Joi.string().pattern(/^1[3-9]\d{9}$/).allow(''),
    allergyHistory: Joi.string().allow(''),
    medicalHistory: Joi.string().allow('')
  })
};

const validate = (schemaName) => {
  return (req, res, next) => {
    const schema = schemas[schemaName];
    
    if (!schema) {
      logger.error(`未找到验证规则: ${schemaName}`);
      return res.status(500).json({
        success: false,
        message: '服务器配置错误'
      });
    }

    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path[0],
        message: detail.message
      }));

      return res.status(400).json({
        success: false,
        message: '请求参数验证失败',
        errors
      });
    }

    req.validatedData = value;
    next();
  };
};

module.exports = validate;
