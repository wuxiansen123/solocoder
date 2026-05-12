-- 智能医疗预约系统 - 预约管理模块增强迁移脚本
-- 执行日期: 2026-05-11

USE medical_appointment;

-- 1. 预约状态流转记录表
CREATE TABLE IF NOT EXISTS `appointment_status_history` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `appointment_id` INT UNSIGNED NOT NULL COMMENT '预约ID',
  `old_status` ENUM('pending', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired') DEFAULT NULL COMMENT '旧状态',
  `new_status` ENUM('pending', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired') NOT NULL COMMENT '新状态',
  `operator_id` INT UNSIGNED DEFAULT NULL COMMENT '操作人ID',
  `operator_role` ENUM('patient', 'doctor', 'admin', 'system') NOT NULL COMMENT '操作人角色',
  `reason` VARCHAR(500) DEFAULT NULL COMMENT '变更原因',
  `remark` TEXT COMMENT '备注',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_appointment_id` (`appointment_id`),
  KEY `idx_old_status` (`old_status`),
  KEY `idx_new_status` (`new_status`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `fk_status_history_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预约状态流转记录';

-- 2. 预约修改历史表
CREATE TABLE IF NOT EXISTS `appointment_modification_history` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `appointment_id` INT UNSIGNED NOT NULL COMMENT '预约ID',
  `operator_id` INT UNSIGNED NOT NULL COMMENT '操作人ID',
  `operator_role` ENUM('patient', 'doctor', 'admin') NOT NULL COMMENT '操作人角色',
  `field_changed` VARCHAR(50) NOT NULL COMMENT '修改的字段',
  `old_value` TEXT COMMENT '旧值',
  `new_value` TEXT COMMENT '新值',
  `reason` VARCHAR(500) DEFAULT NULL COMMENT '修改原因',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_appointment_id` (`appointment_id`),
  KEY `idx_operator_id` (`operator_id`),
  KEY `idx_field_changed` (`field_changed`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `fk_modification_history_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预约修改历史';

-- 3. 预约取消原因表
CREATE TABLE IF NOT EXISTS `appointment_cancellation` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `appointment_id` INT UNSIGNED NOT NULL COMMENT '预约ID',
  `canceller_id` INT UNSIGNED NOT NULL COMMENT '取消人ID',
  `canceller_role` ENUM('patient', 'doctor', 'admin', 'system') NOT NULL COMMENT '取消人角色',
  `reason_code` VARCHAR(50) NOT NULL COMMENT '取消原因代码',
  `reason_detail` TEXT COMMENT '取消原因详情',
  `refund_amount` DECIMAL(10,2) DEFAULT 0.00 COMMENT '退款金额',
  `penalty_amount` DECIMAL(10,2) DEFAULT 0.00 COMMENT '违约金',
  `notification_sent` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已发送通知',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_appointment_id` (`appointment_id`),
  KEY `idx_canceller_id` (`canceller_id`),
  KEY `idx_reason_code` (`reason_code`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `fk_cancellation_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预约取消记录';

-- 4. 更新预约表，添加新字段
ALTER TABLE `appointments` 
ADD COLUMN IF NOT EXISTS `version` INT UNSIGNED NOT NULL DEFAULT 1 COMMENT '乐观锁版本号' AFTER `reminder_sent`,
ADD COLUMN IF NOT EXISTS `expires_at` DATETIME DEFAULT NULL COMMENT '预约过期时间' AFTER `version`;

-- 5. 修改预约表状态枚举，添加 expired 状态
-- 注意：这一步可能需要特殊处理，因为 ENUM 不能直接添加新值
-- 如果是新系统可以直接修改，已有数据需要谨慎处理

-- 6. 创建预约冲突检测记录表（用于统计和分析）
CREATE TABLE IF NOT EXISTS `appointment_conflicts` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `patient_id` INT UNSIGNED NOT NULL COMMENT '患者ID',
  `doctor_id` INT UNSIGNED DEFAULT NULL COMMENT '医生ID',
  `conflict_type` ENUM('patient_time', 'doctor_time', 'no_slots', 'date_duplicate') NOT NULL COMMENT '冲突类型',
  `conflict_date` DATE NOT NULL COMMENT '冲突日期',
  `conflict_start_time` TIME DEFAULT NULL COMMENT '冲突开始时间',
  `conflict_end_time` TIME DEFAULT NULL COMMENT '冲突结束时间',
  `existing_appointment_id` INT UNSIGNED DEFAULT NULL COMMENT '已存在的预约ID',
  `resolved` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已解决',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_patient_id` (`patient_id`),
  KEY `idx_doctor_id` (`doctor_id`),
  KEY `idx_conflict_type` (`conflict_type`),
  KEY `idx_conflict_date` (`conflict_date`),
  KEY `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预约冲突记录';

-- 7. 插入初始化的取消原因代码（可选，用于枚举）
-- 可以在应用层定义取消原因枚举
