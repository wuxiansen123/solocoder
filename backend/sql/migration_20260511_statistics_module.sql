-- 智能医疗预约系统 - 数据统计模块增强迁移脚本
-- 执行日期: 2026-05-11

USE medical_appointment;

-- 1. 预约来源和渠道字段（如果不存在）
ALTER TABLE `appointments` 
ADD COLUMN IF NOT EXISTS `source` ENUM('online', 'offline') DEFAULT 'online' COMMENT '预约来源' AFTER `remark`,
ADD COLUMN IF NOT EXISTS `channel` ENUM('app', 'miniprogram', 'web', 'phone', 'walkin') DEFAULT 'app' COMMENT '预约渠道' AFTER `source`;

-- 2. 每日预约统计汇总表
CREATE TABLE IF NOT EXISTS `statistics_daily_appointments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `stat_date` DATE NOT NULL COMMENT '统计日期',
  `total_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '总预约数',
  `pending_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '待确认数',
  `confirmed_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已确认数',
  `cancelled_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已取消数',
  `completed_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已完成数',
  `no_show_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '未到诊数',
  `online_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '线上预约数',
  `offline_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '线下预约数',
  `app_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'APP预约数',
  `miniprogram_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '小程序预约数',
  `web_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '网站预约数',
  `phone_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '电话预约数',
  `walkin_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '现场预约数',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_stat_date` (`stat_date`),
  KEY `idx_stat_date` (`stat_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='每日预约统计表';

-- 3. 科室预约统计汇总表
CREATE TABLE IF NOT EXISTS `statistics_department_appointments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `stat_date` DATE NOT NULL COMMENT '统计日期',
  `department_id` INT UNSIGNED NOT NULL COMMENT '科室ID',
  `department_name` VARCHAR(100) NOT NULL COMMENT '科室名称',
  `total_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '总预约数',
  `pending_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '待确认数',
  `confirmed_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已确认数',
  `cancelled_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已取消数',
  `completed_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已完成数',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_date_dept` (`stat_date`, `department_id`),
  KEY `idx_stat_date` (`stat_date`),
  KEY `idx_department_id` (`department_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='科室预约统计表';

-- 4. 医生预约统计汇总表
CREATE TABLE IF NOT EXISTS `statistics_doctor_appointments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `stat_date` DATE NOT NULL COMMENT '统计日期',
  `doctor_id` INT UNSIGNED NOT NULL COMMENT '医生ID',
  `doctor_name` VARCHAR(100) NOT NULL COMMENT '医生姓名',
  `department_id` INT UNSIGNED DEFAULT NULL COMMENT '科室ID',
  `department_name` VARCHAR(100) DEFAULT NULL COMMENT '科室名称',
  `total_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '总预约数',
  `pending_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '待确认数',
  `confirmed_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已确认数',
  `cancelled_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已取消数',
  `completed_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已完成数',
  `work_hours` DECIMAL(5,2) DEFAULT 0 COMMENT '工作时长(小时)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_date_doctor` (`stat_date`, `doctor_id`),
  KEY `idx_stat_date` (`stat_date`),
  KEY `idx_doctor_id` (`doctor_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='医生预约统计表';

-- 5. 就诊时段统计表
CREATE TABLE IF NOT EXISTS `statistics_time_slots` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `stat_date` DATE NOT NULL COMMENT '统计日期',
  `hour` TINYINT UNSIGNED NOT NULL COMMENT '小时(0-23)',
  `count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '预约数',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_date_hour` (`stat_date`, `hour`),
  KEY `idx_stat_date` (`stat_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='就诊时段统计表';

-- 6. 用户活动统计表
CREATE TABLE IF NOT EXISTS `statistics_user_activity` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `stat_date` DATE NOT NULL COMMENT '统计日期',
  `new_users` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '新注册用户数',
  `new_patients` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '新患者数',
  `new_doctors` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '新医生数',
  `active_users` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '活跃用户数',
  `active_patients` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '活跃患者数',
  `retention_1d` DECIMAL(5,2) DEFAULT 0 COMMENT '1日留存率(%)',
  `retention_7d` DECIMAL(5,2) DEFAULT 0 COMMENT '7日留存率(%)',
  `retention_30d` DECIMAL(5,2) DEFAULT 0 COMMENT '30日留存率(%)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_stat_date` (`stat_date`),
  KEY `idx_stat_date` (`stat_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户活动统计表';

-- 7. 报表生成记录表
CREATE TABLE IF NOT EXISTS `report_generation_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `report_type` ENUM('daily', 'weekly', 'monthly', 'custom') NOT NULL COMMENT '报表类型',
  `report_name` VARCHAR(200) NOT NULL COMMENT '报表名称',
  `start_date` DATE DEFAULT NULL COMMENT '开始日期',
  `end_date` DATE DEFAULT NULL COMMENT '结束日期',
  `file_path` VARCHAR(500) DEFAULT NULL COMMENT '文件路径',
  `file_size` INT UNSIGNED DEFAULT NULL COMMENT '文件大小(字节)',
  `status` ENUM('pending', 'processing', 'completed', 'failed') DEFAULT 'pending' COMMENT '状态',
  `generated_by` INT UNSIGNED DEFAULT NULL COMMENT '生成人ID',
  `error_message` TEXT DEFAULT NULL COMMENT '错误信息',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` DATETIME DEFAULT NULL,
  KEY `idx_report_type` (`report_type`),
  KEY `idx_status` (`status`),
  KEY `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='报表生成记录';

-- 8. 为现有表添加索引优化统计查询
ALTER TABLE `appointments` ADD INDEX IF NOT EXISTS `idx_date_status` (`appointment_date`, `status`);
ALTER TABLE `appointments` ADD INDEX IF NOT EXISTS `idx_date_channel` (`appointment_date`, `channel`);
ALTER TABLE `appointments` ADD INDEX IF NOT EXISTS `idx_date_source` (`appointment_date`, `source`);
ALTER TABLE `users` ADD INDEX IF NOT EXISTS `idx_role_created` (`role`, `created_at`);
