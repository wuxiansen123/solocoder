-- 智能医疗预约系统数据库初始化脚本

-- 创建数据库
CREATE DATABASE IF NOT EXISTS medical_appointment DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE medical_appointment;

-- 1. 用户表
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `phone` VARCHAR(15) NOT NULL COMMENT '手机号',
  `password` VARCHAR(255) NOT NULL COMMENT '密码（加密后）',
  `name` VARCHAR(50) NOT NULL COMMENT '姓名',
  `role` ENUM('patient', 'doctor', 'admin') NOT NULL DEFAULT 'patient' COMMENT '角色',
  `avatar` VARCHAR(255) DEFAULT NULL COMMENT '头像URL',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否激活',
  `last_login_at` DATETIME DEFAULT NULL COMMENT '最后登录时间',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_phone` (`phone`),
  KEY `idx_role` (`role`),
  KEY `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- 2. 科室表
CREATE TABLE IF NOT EXISTS `departments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '科室名称',
  `description` TEXT COMMENT '科室描述',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='科室表';

-- 3. 医生信息表
CREATE TABLE IF NOT EXISTS `doctors` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL COMMENT '关联用户ID',
  `department_id` INT UNSIGNED NOT NULL COMMENT '所属科室ID',
  `title` VARCHAR(50) NOT NULL COMMENT '职称',
  `specialty` VARCHAR(255) NOT NULL COMMENT '专长',
  `introduction` TEXT COMMENT '个人简介',
  `consultation_fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '挂号费',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否在职',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_user_id` (`user_id`),
  KEY `idx_department_id` (`department_id`),
  CONSTRAINT `fk_doctors_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_doctors_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='医生信息表';

-- 4. 患者信息表
CREATE TABLE IF NOT EXISTS `patients` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL COMMENT '关联用户ID',
  `id_card` VARCHAR(18) NOT NULL COMMENT '身份证号',
  `gender` ENUM('male', 'female', 'other') NOT NULL COMMENT '性别',
  `birthday` DATE NOT NULL COMMENT '出生日期',
  `address` VARCHAR(255) DEFAULT NULL COMMENT '地址',
  `emergency_contact` VARCHAR(50) DEFAULT NULL COMMENT '紧急联系人',
  `emergency_phone` VARCHAR(15) DEFAULT NULL COMMENT '紧急联系电话',
  `allergy_history` TEXT COMMENT '过敏史',
  `medical_history` TEXT COMMENT '病史',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_user_id` (`user_id`),
  UNIQUE KEY `uk_id_card` (`id_card`),
  CONSTRAINT `fk_patients_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='患者信息表';

-- 5. 排班表
CREATE TABLE IF NOT EXISTS `schedules` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `doctor_id` INT UNSIGNED NOT NULL COMMENT '医生ID',
  `department_id` INT UNSIGNED NOT NULL COMMENT '科室ID',
  `schedule_date` DATE NOT NULL COMMENT '排班日期',
  `start_time` TIME NOT NULL COMMENT '开始时间',
  `end_time` TIME NOT NULL COMMENT '结束时间',
  `max_slots` INT UNSIGNED NOT NULL DEFAULT 20 COMMENT '最大号源数',
  `available_slots` INT UNSIGNED NOT NULL DEFAULT 20 COMMENT '剩余号源数',
  `slot_interval` INT UNSIGNED NOT NULL DEFAULT 15 COMMENT '号源间隔（分钟）',
  `status` ENUM('active', 'cancelled') NOT NULL DEFAULT 'active' COMMENT '排班状态',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_doctor_date_time` (`doctor_id`, `schedule_date`, `start_time`),
  KEY `idx_doctor_id` (`doctor_id`),
  KEY `idx_department_id` (`department_id`),
  KEY `idx_schedule_date` (`schedule_date`),
  KEY `idx_status` (`status`),
  CONSTRAINT `fk_schedules_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_schedules_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='排班表';

-- 6. 预约表
CREATE TABLE IF NOT EXISTS `appointments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `patient_id` INT UNSIGNED NOT NULL COMMENT '患者ID',
  `schedule_id` INT UNSIGNED NOT NULL COMMENT '排班ID',
  `appointment_date` DATE NOT NULL COMMENT '预约日期',
  `appointment_time` TIME NOT NULL COMMENT '预约时间',
  `slot_number` INT UNSIGNED NOT NULL COMMENT '预约号',
  `status` ENUM('pending', 'confirmed', 'cancelled', 'completed', 'no_show') NOT NULL DEFAULT 'pending' COMMENT '预约状态',
  `symptoms` TEXT COMMENT '症状描述',
  `remark` TEXT COMMENT '备注',
  `reminder_sent` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已发送提醒',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_schedule_slot` (`schedule_id`, `slot_number`),
  KEY `idx_patient_id` (`patient_id`),
  KEY `idx_schedule_id` (`schedule_id`),
  KEY `idx_appointment_date` (`appointment_date`),
  KEY `idx_status` (`status`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `fk_appointments_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_appointments_schedule` FOREIGN KEY (`schedule_id`) REFERENCES `schedules` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预约表';

-- 7. 验证码表
CREATE TABLE IF NOT EXISTS `verification_codes` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `phone` VARCHAR(15) NOT NULL COMMENT '手机号',
  `code` VARCHAR(6) NOT NULL COMMENT '验证码',
  `type` ENUM('register', 'login', 'reset') NOT NULL DEFAULT 'login' COMMENT '类型',
  `expires_at` DATETIME NOT NULL COMMENT '过期时间',
  `used` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已使用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_phone` (`phone`),
  KEY `idx_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='验证码表';

-- 8. 日志表
CREATE TABLE IF NOT EXISTS `logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED DEFAULT NULL COMMENT '操作用户ID',
  `action` VARCHAR(100) NOT NULL COMMENT '操作类型',
  `module` VARCHAR(50) NOT NULL COMMENT '模块',
  `description` TEXT COMMENT '操作描述',
  `ip` VARCHAR(45) DEFAULT NULL COMMENT 'IP地址',
  `user_agent` VARCHAR(255) DEFAULT NULL COMMENT '用户代理',
  `level` ENUM('debug', 'info', 'warn', 'error') NOT NULL DEFAULT 'info' COMMENT '日志级别',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_user_id` (`user_id`),
  KEY `idx_module` (`module`),
  KEY `idx_action` (`action`),
  KEY `idx_level` (`level`),
  KEY `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='日志表';

-- 初始化数据

-- 插入科室
INSERT INTO `departments` (`name`, `description`) VALUES
('内科', '内科综合门诊'),
('外科', '外科综合门诊'),
('儿科', '儿童保健门诊'),
('妇科', '妇科门诊'),
('口腔科', '口腔疾病诊疗'),
('皮肤科', '皮肤疾病诊疗'),
('中医科', '中医诊疗'),
('眼科', '眼健康诊疗');

-- 插入管理员账号 (密码: admin123, 需要实际运行时生成 bcrypt 哈希)
-- 这里的密码哈希需要在应用启动时重新生成
INSERT INTO `users` (`phone`, `password`, `name`, `role`) VALUES
('13800138000', '$2a$10$placeholder_admin_password_hash', '系统管理员', 'admin');
