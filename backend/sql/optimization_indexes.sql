-- 智能医疗预约系统 - 数据库索引优化脚本
-- 性能优化 - 索引优化
-- 创建时间: 2026-05-11

USE medical_appointment;

-- ============================================================================
-- 1. 用户表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- UNIQUE KEY (phone)
-- 缺少: role, is_active, created_at, last_login_at

-- 按角色查询用户
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 按状态查询用户
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);

-- 按角色和状态联合查询
CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active);

-- 登录时间分析
CREATE INDEX IF NOT EXISTS idx_users_last_login ON users(last_login_at);

-- 注册时间分析
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

-- 复合索引用于统计查询
CREATE INDEX IF NOT EXISTS idx_users_role_created ON users(role, created_at);

-- ============================================================================
-- 2. 患者表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- UNIQUE KEY (user_id)
-- UNIQUE KEY (id_card)
-- 缺少: birthday, emergency_phone

-- 按用户ID查询（已有UNIQUE，确认索引存在）
CREATE INDEX IF NOT EXISTS idx_patients_user_id ON patients(user_id);

-- 按年龄范围查询
CREATE INDEX IF NOT EXISTS idx_patients_birthday ON patients(birthday);

-- 紧急联系人电话查询
CREATE INDEX IF NOT EXISTS idx_patients_emergency_phone ON patients(emergency_phone);

-- 复合索引用于患者统计
CREATE INDEX IF NOT EXISTS idx_patients_created_at ON patients(created_at);

-- ============================================================================
-- 3. 医生表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- UNIQUE KEY (user_id)
-- 缺少: department_id, is_active, title

-- 按科室查询医生
CREATE INDEX IF NOT EXISTS idx_doctors_department ON doctors(department_id);

-- 按状态查询医生
CREATE INDEX IF NOT EXISTS idx_doctors_is_active ON doctors(is_active);

-- 按职称查询医生
CREATE INDEX IF NOT EXISTS idx_doctors_title ON doctors(title);

-- 按科室和状态联合查询
CREATE INDEX IF NOT EXISTS idx_doctors_dept_active ON doctors(department_id, is_active);

-- 按用户ID查询
CREATE INDEX IF NOT EXISTS idx_doctors_user_id ON doctors(user_id);

-- 复合索引用于医生统计
CREATE INDEX IF NOT EXISTS idx_doctors_created_at ON doctors(created_at);

-- ============================================================================
-- 4. 科室表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- UNIQUE KEY (name)
-- 缺少: is_active

-- 按状态查询科室
CREATE INDEX IF NOT EXISTS idx_departments_is_active ON departments(is_active);

-- 按排序字段
CREATE INDEX IF NOT EXISTS idx_departments_sort_order ON departments(sort_order);

-- ============================================================================
-- 5. 排班表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: doctor_id, schedule_date, start_time, end_time, is_available

-- 医生排班查询（最核心查询）
CREATE INDEX IF NOT EXISTS idx_schedules_doctor_date ON schedules(doctor_id, schedule_date);

-- 按日期范围查询排班
CREATE INDEX IF NOT EXISTS idx_schedules_date ON schedules(schedule_date);

-- 按可用状态查询
CREATE INDEX IF NOT EXISTS idx_schedules_available ON schedules(is_available);

-- 复合索引用于排班查询
CREATE INDEX IF NOT EXISTS idx_schedules_dept_date ON schedules(department_id, schedule_date);

-- 按医生和状态查询
CREATE INDEX IF NOT EXISTS idx_schedules_doctor_available ON schedules(doctor_id, is_available);

-- 按时间段查询
CREATE INDEX IF NOT EXISTS idx_schedules_time ON schedules(start_time, end_time);

-- 复合索引用于预约冲突检测
CREATE INDEX IF NOT EXISTS idx_schedules_doctor_date_time ON schedules(doctor_id, schedule_date, start_time);

-- 预约数索引
CREATE INDEX IF NOT EXISTS idx_schedules_date_status ON schedules(schedule_date, is_available);

-- ============================================================================
-- 6. 预约表优化 (最核心表，需要重点优化)
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: patient_id, doctor_id, schedule_id, appointment_date, status, source, channel

-- 患者预约历史查询
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);

-- 医生预约查询
CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON appointments(doctor_id);

-- 排班预约查询
CREATE INDEX IF NOT EXISTS idx_appointments_schedule ON appointments(schedule_id);

-- 按预约日期查询（核心查询）
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);

-- 按状态查询
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);

-- 复合索引 - 医生+日期（高频查询）
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(doctor_id, appointment_date);

-- 复合索引 - 患者+日期（高频查询）
CREATE INDEX IF NOT EXISTS idx_appointments_patient_date ON appointments(patient_id, appointment_date);

-- 复合索引 - 科室+日期（统计查询）
CREATE INDEX IF NOT EXISTS idx_appointments_dept_date ON appointments(department_id, appointment_date);

-- 复合索引 - 日期+状态（统计查询）
CREATE INDEX IF NOT EXISTS idx_appointments_date_status ON appointments(appointment_date, status);

-- 复合索引 - 医生+状态（医生查看待处理预约）
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_status ON appointments(doctor_id, status);

-- 复合索引 - 患者+状态（患者查看历史预约）
CREATE INDEX IF NOT EXISTS idx_appointments_patient_status ON appointments(patient_id, status);

-- 预约来源分析
CREATE INDEX IF NOT EXISTS idx_appointments_source ON appointments(source);

-- 预约渠道分析
CREATE INDEX IF NOT EXISTS idx_appointments_channel ON appointments(channel);

-- 预约时段分析
CREATE INDEX IF NOT EXISTS idx_appointments_time ON appointments(appointment_time);

-- 复合索引 - 日期+时间（时段分布统计）
CREATE INDEX IF NOT EXISTS idx_appointments_date_time ON appointments(appointment_date, appointment_time);

-- 取消原因分析
CREATE INDEX IF NOT EXISTS idx_appointments_cancel_reason ON appointments(cancellationReason);

-- 创建时间索引
CREATE INDEX IF NOT EXISTS idx_appointments_created_at ON appointments(created_at);

-- 患者查看预约历史（最新的在前）
CREATE INDEX IF NOT EXISTS idx_appointments_patient_created ON appointments(patient_id, created_at DESC);

-- 医生查看今日预约
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date_status ON appointments(doctor_id, appointment_date, status);

-- ============================================================================
-- 7. 预约状态历史表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: appointment_id, changed_by, status

-- 按预约查询状态历史
CREATE INDEX IF NOT EXISTS idx_appt_status_history_appointment ON appointment_status_history(appointment_id);

-- 按变更人查询
CREATE INDEX IF NOT EXISTS idx_appt_status_history_changer ON appointment_status_history(changedBy);

-- 按状态查询
CREATE INDEX IF NOT EXISTS idx_appt_status_history_status ON appointment_status_history(fromStatus);

-- 复合索引 - 预约+状态
CREATE INDEX IF NOT EXISTS idx_appt_status_history_appt_status ON appointment_status_history(appointment_id, fromStatus);

-- 创建时间索引
CREATE INDEX IF NOT EXISTS idx_appt_status_history_created ON appointment_status_history(createdAt);

-- ============================================================================
-- 8. 预约修改历史表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: appointment_id, modified_by

-- 按预约查询修改历史
CREATE INDEX IF NOT EXISTS idx_appt_mod_history_appointment ON appointment_modification_history(appointment_id);

-- 按修改人查询
CREATE INDEX IF NOT EXISTS idx_appt_mod_history_modifier ON appointment_modification_history(modifiedBy);

-- 创建时间索引
CREATE INDEX IF NOT EXISTS idx_appt_mod_history_created ON appointment_modification_history(createdAt);

-- ============================================================================
-- 9. 预约取消表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- UNIQUE KEY (appointment_id)
-- 缺少: cancelled_by, reason

-- 按取消人查询
CREATE INDEX IF NOT EXISTS idx_appt_cancellations_canceller ON appointment_cancellations(cancelledBy);

-- 按原因查询
CREATE INDEX IF NOT EXISTS idx_appt_cancellations_reason ON appointment_cancellations(reason);

-- 创建时间索引
CREATE INDEX IF NOT EXISTS idx_appt_cancellations_created ON appointment_cancellations(createdAt);

-- ============================================================================
-- 10. 通知模板表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: type, trigger_event, is_active

-- 按类型查询
CREATE INDEX IF NOT EXISTS idx_notification_templates_type ON notification_templates(type);

-- 按触发事件查询
CREATE INDEX IF NOT EXISTS idx_notification_templates_event ON notification_templates(triggerEvent);

-- 按状态查询
CREATE INDEX IF NOT EXISTS idx_notification_templates_active ON notification_templates(isActive);

-- 复合索引 - 类型+触发事件
CREATE INDEX IF NOT EXISTS idx_notification_templates_type_event ON notification_templates(type, triggerEvent);

-- ============================================================================
-- 11. 通知记录表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: user_id, appointment_id, template_id, status, sent_at

-- 按用户查询通知
CREATE INDEX IF NOT EXISTS idx_notification_records_user ON notification_records(userId);

-- 按预约查询通知
CREATE INDEX IF NOT EXISTS idx_notification_records_appointment ON notification_records(appointmentId);

-- 按模板查询
CREATE INDEX IF NOT EXISTS idx_notification_records_template ON notification_records(templateId);

-- 按状态查询
CREATE INDEX IF NOT EXISTS idx_notification_records_status ON notification_records(status);

-- 复合索引 - 用户+状态
CREATE INDEX IF NOT EXISTS idx_notification_records_user_status ON notification_records(userId, status);

-- 复合索引 - 用户+时间
CREATE INDEX IF NOT EXISTS idx_notification_records_user_sent ON notification_records(userId, sentAt);

-- 发送时间索引
CREATE INDEX IF NOT EXISTS idx_notification_records_sent_at ON notification_records(sentAt);

-- 创建时间索引
CREATE INDEX IF NOT EXISTS idx_notification_records_created ON notification_records(createdAt);

-- ============================================================================
-- 12. 通知设置表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- UNIQUE KEY (user_id)
-- 缺少: is_enabled

-- 按状态查询
CREATE INDEX IF NOT EXISTS idx_notification_settings_active ON notification_settings(isEnabled);

-- ============================================================================
-- 13. 用户设备表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: user_id, device_token, push_provider, is_active

-- 按用户查询设备
CREATE INDEX IF NOT EXISTS idx_user_devices_user ON user_devices(userId);

-- 按设备令牌查询
CREATE INDEX IF NOT EXISTS idx_user_devices_token ON user_devices(pushToken);

-- 按推送服务商查询
CREATE INDEX IF NOT EXISTS idx_user_devices_provider ON user_devices(pushProvider);

-- 按状态查询
CREATE INDEX IF NOT EXISTS idx_user_devices_active ON user_devices(isActive);

-- 复合索引 - 用户+状态
CREATE INDEX IF NOT EXISTS idx_user_devices_user_active ON user_devices(userId, isActive);

-- 最后活跃时间
CREATE INDEX IF NOT EXISTS idx_user_devices_last_active ON user_devices(lastActiveAt);

-- ============================================================================
-- 14. 验证码表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: phone, code_type, is_used, expires_at

-- 按手机号查询
CREATE INDEX IF NOT EXISTS idx_verification_codes_phone ON verification_codes(phone);

-- 按类型查询
CREATE INDEX IF NOT EXISTS idx_verification_codes_type ON verification_codes(codeType);

-- 按使用状态查询
CREATE INDEX IF NOT EXISTS idx_verification_codes_used ON verification_codes(isUsed);

-- 复合索引 - 手机号+类型+状态（验证码验证查询）
CREATE INDEX IF NOT EXISTS idx_verification_codes_phone_type_used ON verification_codes(phone, codeType, isUsed);

-- 过期时间索引（清理过期验证码）
CREATE INDEX IF NOT EXISTS idx_verification_codes_expires ON verification_codes(expiresAt);

-- 创建时间索引
CREATE INDEX IF NOT EXISTS idx_verification_codes_created ON verification_codes(createdAt);

-- ============================================================================
-- 15. 日志表优化
-- ============================================================================

-- 已有索引分析:
-- PRIMARY KEY (id)
-- 缺少: user_id, level, created_at

-- 按用户查询日志
CREATE INDEX IF NOT EXISTS idx_logs_user ON logs(userId);

-- 按日志级别查询
CREATE INDEX IF NOT EXISTS idx_logs_level ON logs(level);

-- 创建时间索引
CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(createdAt);

-- 复合索引 - 级别+时间
CREATE INDEX IF NOT EXISTS idx_logs_level_created ON logs(level, createdAt);

-- 复合索引 - 用户+时间
CREATE INDEX IF NOT EXISTS idx_logs_user_created ON logs(userId, createdAt);

-- ============================================================================
-- 16. 统计表优化 (数据统计模块新增的表)
-- ============================================================================

-- 每日预约统计
-- 已有唯一索引: idx_stat_daily_date
CREATE INDEX IF NOT EXISTS idx_stat_daily_created ON statistics_daily_appointments(createdAt);

-- 科室预约统计
-- 已有唯一索引: idx_stat_dept_date_dept
CREATE INDEX IF NOT EXISTS idx_stat_dept_dept ON statistics_department_appointments(departmentId);
CREATE INDEX IF NOT EXISTS idx_stat_dept_created ON statistics_department_appointments(createdAt);

-- 医生预约统计
-- 已有唯一索引: idx_stat_doctor_date_doctor
CREATE INDEX IF NOT EXISTS idx_stat_doctor_doctor ON statistics_doctor_appointments(doctorId);
CREATE INDEX IF NOT EXISTS idx_stat_doctor_dept ON statistics_doctor_appointments(departmentId);
CREATE INDEX IF NOT EXISTS idx_stat_doctor_created ON statistics_doctor_appointments(createdAt);

-- 时段统计
-- 已有唯一索引: idx_stat_timeslot_date_hour
CREATE INDEX IF NOT EXISTS idx_stat_timeslot_created ON statistics_time_slots(createdAt);

-- 用户活动统计
-- 已有唯一索引: idx_stat_user_date
CREATE INDEX IF NOT EXISTS idx_stat_user_created ON statistics_user_activity(createdAt);

-- 报表生成日志
CREATE INDEX IF NOT EXISTS idx_report_log_type ON report_generation_logs(reportType);
CREATE INDEX IF NOT EXISTS idx_report_log_status ON report_generation_logs(status);
CREATE INDEX IF NOT EXISTS idx_report_log_created ON report_generation_logs(createdAt);
CREATE INDEX IF NOT EXISTS idx_report_log_generated ON report_generation_logs(generatedBy);
CREATE INDEX IF NOT EXISTS idx_report_log_completed ON report_generation_logs(completedAt);

-- ============================================================================
-- 17. 慢查询优化建议 - 复合索引
-- ============================================================================

-- 预约查询场景: 医生查看今日所有预约
-- 索引: idx_appointments_doctor_date_status (已创建)

-- 预约查询场景: 患者查看自己的预约历史
-- 索引: idx_appointments_patient_created (已创建)

-- 统计场景: 按日期统计各科室预约量
-- 索引: idx_appointments_dept_date (已创建)

-- 统计场景: 按日期统计各状态预约数
-- 索引: idx_appointments_date_status (已创建)

-- 统计场景: 按医生统计工作量
-- 索引: idx_appointments_doctor_date (已创建)

-- 排班查询场景: 查看医生某天排班
-- 索引: idx_schedules_doctor_date (已创建)

-- 排班查询场景: 查看科室某天排班
-- 索引: idx_schedules_dept_date (已创建)

-- 通知场景: 查询用户未读通知
-- 索引: idx_notification_records_user_status (已创建)

-- ============================================================================
-- 18. 全文搜索索引 (可选，根据需要启用)
-- ============================================================================

-- 患者姓名搜索（如果需要模糊搜索）
-- CREATE FULLTEXT INDEX idx_patients_name_search ON users(name);

-- 科室名称搜索
-- CREATE FULLTEXT INDEX idx_departments_name_search ON departments(name);

-- 医生姓名搜索
-- CREATE FULLTEXT INDEX idx_doctors_name_search ON users(name);

-- ============================================================================
-- 19. 检查表大小和索引使用情况
-- ============================================================================

-- 查询各表大小（MB）
SELECT 
  table_name AS '表名',
  ROUND(((data_length + index_length) / 1024 / 1024), 2) AS '大小(MB)',
  table_rows AS '行数'
FROM information_schema.tables
WHERE table_schema = DATABASE()
ORDER BY (data_length + index_length) DESC;

-- 查询索引使用情况（需要 PROCESS 权限）
-- SELECT 
--   OBJECT_NAME AS '表名',
--   INDEX_NAME AS '索引名',
--   COUNT_STAR AS '使用次数'
-- FROM performance_schema.table_io_waits_summary_by_index_usage
-- WHERE OBJECT_SCHEMA = DATABASE()
-- AND INDEX_NAME IS NOT NULL
-- ORDER BY COUNT_STAR DESC;

-- ============================================================================
-- 20. 建议定期执行的维护命令
-- ============================================================================

-- 分析表（更新统计信息，帮助查询优化器）
-- ANALYZE TABLE appointments;
-- ANALYZE TABLE schedules;
-- ANALYZE TABLE users;
-- ANALYZE TABLE patients;
-- ANALYZE TABLE doctors;

-- 优化表（整理碎片）
-- OPTIMIZE TABLE appointments;
-- OPTIMIZE TABLE schedules;

-- 检查表
-- CHECK TABLE appointments;
-- CHECK TABLE schedules;

-- ============================================================================
-- 索引创建完成提示
-- ============================================================================

SELECT '数据库索引优化完成！' AS message;
