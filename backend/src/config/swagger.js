const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: '智能医疗预约系统 API',
      version: '1.0.0',
      description: '面向社区医疗机构的智能预约管理平台 API 文档',
      contact: {
        name: 'API Support',
        email: 'support@medical-appointment.com'
      }
    },
    servers: [
      {
        url: '/api/v1',
        description: 'API 基础路径'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: '使用 JWT 进行认证'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'integer', description: '用户ID' },
            phone: { type: 'string', description: '手机号' },
            name: { type: 'string', description: '姓名' },
            role: { type: 'string', enum: ['patient', 'doctor', 'admin'], description: '角色' },
            avatar: { type: 'string', description: '头像URL' },
            isActive: { type: 'boolean', description: '是否激活' },
            lastLoginAt: { type: 'string', format: 'date-time', description: '最后登录时间' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        Department: {
          type: 'object',
          properties: {
            id: { type: 'integer', description: '科室ID' },
            name: { type: 'string', description: '科室名称' },
            description: { type: 'string', description: '科室描述' },
            isActive: { type: 'boolean', description: '是否启用' }
          }
        },
        Doctor: {
          type: 'object',
          properties: {
            id: { type: 'integer', description: '医生ID' },
            userId: { type: 'integer', description: '用户ID' },
            departmentId: { type: 'integer', description: '科室ID' },
            title: { type: 'string', description: '职称' },
            specialty: { type: 'string', description: '专长' },
            introduction: { type: 'string', description: '个人简介' },
            consultationFee: { type: 'number', description: '挂号费' },
            isActive: { type: 'boolean', description: '是否在职' }
          }
        },
        Schedule: {
          type: 'object',
          properties: {
            id: { type: 'integer', description: '排班ID' },
            doctorId: { type: 'integer', description: '医生ID' },
            departmentId: { type: 'integer', description: '科室ID' },
            scheduleDate: { type: 'string', format: 'date', description: '排班日期' },
            startTime: { type: 'string', description: '开始时间' },
            endTime: { type: 'string', description: '结束时间' },
            maxSlots: { type: 'integer', description: '最大号源数' },
            availableSlots: { type: 'integer', description: '剩余号源数' },
            slotInterval: { type: 'integer', description: '号源间隔(分钟)' },
            status: { type: 'string', enum: ['active', 'cancelled'], description: '排班状态' }
          }
        },
        Appointment: {
          type: 'object',
          properties: {
            id: { type: 'integer', description: '预约ID' },
            patientId: { type: 'integer', description: '患者ID' },
            scheduleId: { type: 'integer', description: '排班ID' },
            appointmentDate: { type: 'string', format: 'date', description: '预约日期' },
            appointmentTime: { type: 'string', description: '预约时间' },
            slotNumber: { type: 'integer', description: '预约号' },
            status: { 
              type: 'string', 
              enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'], 
              description: '预约状态' 
            },
            symptoms: { type: 'string', description: '症状描述' },
            remark: { type: 'string', description: '备注' },
            reminderSent: { type: 'boolean', description: '是否已发送提醒' }
          }
        },
        ApiResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', description: '是否成功' },
            message: { type: 'string', description: '消息' },
            data: { type: 'object', description: '返回数据' }
          }
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ]
  },
  apis: ['./src/routes/*.js']
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
