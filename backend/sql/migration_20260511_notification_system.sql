-- 智能医疗预约系统 - 就诊提醒模块增强迁移脚本
-- 执行日期: 2026-05-11

USE medical_appointment;

-- 1. 通知模板表
CREATE TABLE IF NOT EXISTS `notification_templates` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '模板名称',
  `code` VARCHAR(50) NOT NULL COMMENT '模板代码（唯一标识）',
  `type` ENUM('sms', 'push', 'email', 'in_app') NOT NULL COMMENT '通知类型',
  `trigger_event` ENUM('appointment_success', 'day_before', 'hour_before', 'appointment_cancelled', 'appointment_completed', 'custom') NOT NULL COMMENT '触发事件',
  `title` VARCHAR(200) DEFAULT NULL COMMENT '标题（推送/邮件使用）',
  `content` TEXT NOT NULL COMMENT '通知内容',
  `language` VARCHAR(10) NOT NULL DEFAULT 'zh-CN' COMMENT '语言',
  `variables` JSON DEFAULT NULL COMMENT '可用变量列表',
  `external_template_code` VARCHAR(100) DEFAULT NULL COMMENT '外部服务商模板代码',
  `channel_config` JSON DEFAULT NULL COMMENT '渠道特定配置',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `priority` INT NOT NULL DEFAULT 0 COMMENT '优先级',
  `created_by` INT UNSIGNED DEFAULT NULL COMMENT '创建人ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_code` (`code`),
  KEY `idx_type` (`type`),
  KEY `idx_trigger_event` (`trigger_event`),
  KEY `idx_is_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='通知模板';

-- 2. 通知发送记录表
CREATE TABLE IF NOT EXISTS `notification_records` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `notification_id` VARCHAR(50) NOT NULL COMMENT '通知唯一ID',
  `template_id` INT UNSIGNED DEFAULT NULL COMMENT '使用的模板ID',
  `template_code` VARCHAR(50) DEFAULT NULL COMMENT '模板代码',
  `user_id` INT UNSIGNED NOT NULL COMMENT '接收用户ID',
  `appointment_id` INT UNSIGNED DEFAULT NULL COMMENT '关联预约ID',
  `type` ENUM('sms', 'push', 'email', 'in_app') NOT NULL COMMENT '通知类型',
  `channel` ENUM('sms', 'push_apns', 'push_fcm', 'push_jpush', 'email', 'in_app') NOT NULL COMMENT '发送渠道',
  `title` VARCHAR(200) DEFAULT NULL COMMENT '标题',
  `content` TEXT NOT NULL COMMENT '发送内容',
  `recipient` VARCHAR(255) NOT NULL COMMENT '接收者（手机号/设备ID/邮箱）',
  `status` ENUM('pending', 'sending', 'sent', 'delivered', 'failed', 'cancelled') NOT NULL DEFAULT 'pending' COMMENT '发送状态',
  `error_code` VARCHAR(50) DEFAULT NULL COMMENT '错误代码',
  `error_message` TEXT DEFAULT NULL COMMENT '错误信息',
  `provider_message_id` VARCHAR(100) DEFAULT NULL COMMENT '服务商返回的消息ID',
  `sent_at` DATETIME DEFAULT NULL COMMENT '发送时间',
  `delivered_at` DATETIME DEFAULT NULL COMMENT '送达时间',
  `opned_at` DATETIME DEFAULT NULL COMMENT '打开时间',
  `clicked_at` DATETIME DEFAULT NULL COMMENT '点击时间',
  `open_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '打开次数',
  `click_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '点击次数',
  `retry_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '重试次数',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_notification_id` (`notification_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_appointment_id` (`appointment_id`),
  KEY `idx_template_id` (`template_id`),
  KEY `idx_type` (`type`),
  KEY `idx_status` (`status`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_sent_at` (`sent_at`),
  CONSTRAINT `fk_notification_template` FOREIGN KEY (`template_id`) REFERENCES `notification_templates` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='通知发送记录';

-- 3. 用户通知设置表
CREATE TABLE IF NOT EXISTS `notification_settings` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL COMMENT '用户ID',
  `notification_type` ENUM('appointment_success', 'day_before', 'hour_before', 'appointment_cancelled', 'appointment_completed', 'system') NOT NULL COMMENT '通知类型',
  `channel_sms` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否开启短信通知',
  `channel_push` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否开启推送通知',
  `channel_email` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否开启邮件通知',
  `channel_in_app` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否开启系统内通知',
  `custom_time` INT DEFAULT NULL COMMENT '自定义提醒时间（分钟，如：1440=提前1天，60=提前1小时）',
  `frequency` ENUM('once', 'multiple') NOT NULL DEFAULT 'once' COMMENT '提醒频率',
  `is_enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用该类型通知',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_user_type` (`user_id`, `notification_type`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_notification_type` (`notification_type`),
  CONSTRAINT `fk_notification_settings_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户通知设置';

-- 4. 设备注册表（用于推送）
CREATE TABLE IF NOT EXISTS `user_devices` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL COMMENT '用户ID',
  `device_id` VARCHAR(100) NOT NULL COMMENT '设备唯一ID',
  `device_type` ENUM('ios', 'android', 'web') NOT NULL COMMENT '设备类型',
  `device_name` VARCHAR(100) DEFAULT NULL COMMENT '设备名称',
  `push_token` VARCHAR(255) DEFAULT NULL COMMENT '推送令牌',
  `push_provider` ENUM('apns', 'fcm', 'jpush', 'getui') DEFAULT NULL COMMENT '推送服务商',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否活跃',
  `last_active_at` DATETIME DEFAULT NULL COMMENT '最后活跃时间',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_device_id` (`device_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_device_type` (`device_type`),
  KEY `idx_is_active` (`is_active`),
  CONSTRAINT `fk_devices_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户设备注册';

-- 5. 通知统计视图（可选，用于报表）
-- 实际实现时可以用定时任务生成统计数据

-- 6. 初始化默认通知模板
INSERT INTO `notification_templates` (`name`, `code`, `type`, `trigger_event`, `title`, `content`, `language`, `external_template_code`, `variables`, `is_active`, `priority`) VALUES
-- 预约成功 - 短信
('预约成功提醒（短信）', 'appointment_success_sms', 'sms', 'appointment_success', NULL, '【医疗预约系统】您已成功预约{{doctorName}}医生，就诊时间：{{date}} {{time}}，科室：{{department}}，请准时就诊。', 'zh-CN', 'SMS_APPOINTMENT_SUCCESS', '["patientName","doctorName","department","date","time","hospitalName"]', 1, 1),
-- 就诊前1天 - 短信
('就诊前1天提醒（短信）', 'day_before_sms', 'sms', 'day_before', NULL, '【医疗预约系统】温馨提醒：您明天{{time}}有预约，医生：{{doctorName}}，科室：{{department}}，请准时就诊。', 'zh-CN', 'SMS_DAY_BEFORE', '["patientName","doctorName","department","date","time"]', 1, 1),
-- 就诊前1小时 - 短信
('就诊前1小时提醒（短信）', 'hour_before_sms', 'sms', 'hour_before', NULL, '【医疗预约系统】即将到预约时间，您{{time}}有{{doctorName}}医生的预约，科室：{{department}}，请前往就诊。', 'zh-CN', 'SMS_HOUR_BEFORE', '["patientName","doctorName","department","time"]', 1, 1),
-- 预约取消 - 短信
('预约取消提醒（短信）', 'appointment_cancelled_sms', 'sms', 'appointment_cancelled', NULL, '【医疗预约系统】您的预约已取消，原预约时间：{{date}} {{time}}，医生：{{doctorName}}，取消原因：{{cancelReason}}。', 'zh-CN', 'SMS_CANCEL', '["patientName","doctorName","date","time","cancelReason"]', 1, 1),
-- 预约成功 - 推送
('预约成功提醒（推送）', 'appointment_success_push', 'push', 'appointment_success', '预约成功通知', '您已成功预约{{doctorName}}医生\n就诊时间：{{date}} {{time}}\n科室：{{department}}', 'zh-CN', NULL, '["patientName","doctorName","department","date","time"]', 1, 2),
-- 就诊前1天 - 推送
('就诊前1天提醒（推送）', 'day_before_push', 'push', 'day_before', '就诊提醒', '明天{{time}}有预约\n医生：{{doctorName}}\n科室：{{department}}', 'zh-CN', NULL, '["patientName","doctorName","department","time"]', 1, 2),
-- 就诊前1小时 - 推送
('就诊前1小时提醒（推送）', 'hour_before_push', 'push', 'hour_before', '即将就诊提醒', '{{time}}有{{doctorName}}医生的预约，请准时前往{{department}}', 'zh-CN', NULL, '["patientName","doctorName","department","time"]', 1, 2),
-- 预约取消 - 推送
('预约取消提醒（推送）', 'appointment_cancelled_push', 'push', 'appointment_cancelled', '预约已取消', '您的预约已取消\n原时间：{{date}} {{time}}\n原因：{{cancelReason}}', 'zh-CN', NULL, '["patientName","date","time","cancelReason"]', 1, 2),
-- 预约成功 - 系统内
('预约成功（系统内）', 'appointment_success_inapp', 'in_app', 'appointment_success', '预约成功', '您已成功预约{{doctorName}}医生，就诊时间：{{date}} {{time}}', 'zh-CN', NULL, '["doctorName","date","time","department"]', 1, 3),
-- 就诊前1天 - 系统内
('就诊前1天（系统内）', 'day_before_inapp', 'in_app', 'day_before', '就诊提醒', '明天{{time}}有预约，请准时前往', 'zh-CN', NULL, '["doctorName","department","time"]', 1, 3),
-- 就诊前1小时 - 系统内
('就诊前1小时（系统内）', 'hour_before_inapp', 'in_app', 'hour_before', '即将就诊', '{{time}}有预约，请前往{{department}}', 'zh-CN', NULL, '["doctorName","department","time"]', 1, 3);

-- 7. 为预约表添加更多提醒相关字段
ALTER TABLE `appointments` 
ADD COLUMN IF NOT EXISTS `appointment_success_notified` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '预约成功通知是否已发送' AFTER `reminder_sent`,
ADD COLUMN IF NOT EXISTS `day_before_reminder_sent` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '就诊前1天提醒是否已发送' AFTER `appointment_success_notified`,
ADD COLUMN IF NOT EXISTS `hour_before_reminder_sent` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '就诊前1小时提醒是否已发送' AFTER `day_before_reminder_sent`,
ADD COLUMN IF NOT EXISTS `custom_reminder_minutes` INT DEFAULT NULL COMMENT '用户自定义的提醒时间（分钟）' AFTER `hour_before_reminder_sent`;

-- 8. 创建索引优化查询
ALTER TABLE `notification_records` ADD INDEX IF NOT EXISTS `idx_status_created` (`status`, `created_at`);
ALTER TABLE `notification_records` ADD INDEX IF NOT EXISTS `idx_user_status` (`user_id`, `status`);
