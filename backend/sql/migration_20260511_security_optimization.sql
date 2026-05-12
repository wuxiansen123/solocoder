-- 智能医疗预约系统 - 安全优化迁移脚本
-- 审计日志表、敏感数据加密、权限增强
-- 创建时间: 2026-05-11

USE medical_appointment;

-- ============================================================================
-- 1. 审计日志表
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  action ENUM(
    'login', 'logout', 'register', 'password_change',
    'create', 'read', 'update', 'delete',
    'export', 'import', 'config_change', 'permission_change',
    'sensitive_data_access', 'error', 'warning'
  ) NOT NULL,
  resource VARCHAR(100) NOT NULL,
  resource_id VARCHAR(50) NULL,
  description TEXT NULL,
  user_id INT UNSIGNED NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(500) NULL,
  request_method VARCHAR(10) NULL,
  request_url VARCHAR(500) NULL,
  old_value JSON NULL,
  new_value JSON NULL,
  success BOOLEAN NOT NULL DEFAULT TRUE,
  error_message TEXT NULL,
  severity ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'low',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);
CREATE INDEX idx_audit_logs_ip ON audit_logs(ip_address);
CREATE INDEX idx_audit_logs_success ON audit_logs(success);
CREATE INDEX idx_audit_logs_severity ON audit_logs(severity);
CREATE INDEX idx_audit_logs_created_action ON audit_logs(created_at, action);
CREATE INDEX idx_audit_logs_user_created ON audit_logs(user_id, created_at);

-- ============================================================================
-- 2. 角色权限表 (RBAC)
-- ============================================================================

CREATE TABLE IF NOT EXISTS roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permissions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  resource VARCHAR(50) NOT NULL,
  action VARCHAR(20) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  role_id INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
  CONSTRAINT unique_role_permission UNIQUE (role_id, permission_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT unique_user_role UNIQUE (user_id, role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. 初始化角色
-- ============================================================================

INSERT INTO roles (name, description) VALUES
('patient', '患者用户 - 只能访问自己的预约和个人信息'),
('doctor', '医生用户 - 可以管理自己的排班和预约'),
('admin', '管理员用户 - 拥有系统完全访问权限')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- ============================================================================
-- 4. 初始化权限
-- ============================================================================

INSERT INTO permissions (name, description, resource, action) VALUES
('appointment:read', '查看预约', 'appointment', 'read'),
('appointment:create', '创建预约', 'appointment', 'create'),
('appointment:update', '更新预约', 'appointment', 'update'),
('appointment:delete', '取消预约', 'appointment', 'delete'),
('appointment:export', '导出预约数据', 'appointment', 'export'),

('schedule:read', '查看排班', 'schedule', 'read'),
('schedule:create', '创建排班', 'schedule', 'create'),
('schedule:update', '更新排班', 'schedule', 'update'),
('schedule:delete', '删除排班', 'schedule', 'delete'),

('patient:read', '查看患者信息', 'patient', 'read'),
('patient:update', '更新患者信息', 'patient', 'update'),

('doctor:read', '查看医生信息', 'doctor', 'read'),
('doctor:create', '创建医生', 'doctor', 'create'),
('doctor:update', '更新医生信息', 'doctor', 'update'),
('doctor:delete', '删除医生', 'doctor', 'delete'),

('department:read', '查看科室', 'department', 'read'),
('department:create', '创建科室', 'department', 'create'),
('department:update', '更新科室', 'department', 'update'),
('department:delete', '删除科室', 'department', 'delete'),

('stats:read', '查看统计数据', 'stats', 'read'),
('stats:export', '导出统计数据', 'stats', 'export'),

('user:read', '查看用户', 'user', 'read'),
('user:create', '创建用户', 'user', 'create'),
('user:update', '更新用户', 'user', 'update'),
('user:delete', '删除用户', 'user', 'delete'),
('user:permission', '管理用户权限', 'user', 'permission'),

('notification:read', '查看通知', 'notification', 'read'),
('notification:create', '创建通知', 'notification', 'create'),
('notification:send', '发送通知', 'notification', 'send'),

('audit:read', '查看审计日志', 'audit', 'read'),
('config:manage', '管理系统配置', 'config', 'manage'),

('system:backup', '系统备份', 'system', 'backup'),
('system:restore', '系统恢复', 'system', 'restore'),
('system:monitor', '系统监控', 'system', 'monitor')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- ============================================================================
-- 5. 角色权限分配
-- ============================================================================

-- 患者权限
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'patient' AND p.name IN (
  'appointment:read',
  'appointment:create',
  'appointment:update',
  'appointment:delete',
  'patient:read',
  'patient:update',
  'doctor:read',
  'department:read',
  'schedule:read',
  'notification:read'
);

-- 医生权限
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'doctor' AND p.name IN (
  'appointment:read',
  'appointment:update',
  'patient:read',
  'doctor:read',
  'doctor:update',
  'department:read',
  'schedule:read',
  'schedule:create',
  'schedule:update',
  'schedule:delete',
  'stats:read',
  'notification:read',
  'notification:send'
);

-- 管理员权限（所有权限）
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'admin';

-- ============================================================================
-- 6. 为用户分配默认角色
-- ============================================================================

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u
JOIN roles r ON u.role = r.name;

-- ============================================================================
-- 7. API 请求限流表
-- ============================================================================

CREATE TABLE IF NOT EXISTS rate_limit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  identifier VARCHAR(255) NOT NULL,
  endpoint VARCHAR(255) NOT NULL,
  requests INT UNSIGNED NOT NULL DEFAULT 1,
  window_start TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT unique_rate_limit UNIQUE (identifier, endpoint)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_rate_limit_identifier ON rate_limit(identifier);
CREATE INDEX idx_rate_limit_window ON rate_limit(window_start);

-- ============================================================================
-- 8. 安全黑名单表
-- ============================================================================

CREATE TABLE IF NOT EXISTS security_blacklist (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  type ENUM('ip', 'token', 'user') NOT NULL,
  value VARCHAR(500) NOT NULL,
  reason VARCHAR(255) NULL,
  expires_at TIMESTAMP NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT idx_blacklist_type_value UNIQUE (type, value)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_blacklist_type ON security_blacklist(type);
CREATE INDEX idx_blacklist_value ON security_blacklist(value);
CREATE INDEX idx_blacklist_expires ON security_blacklist(expires_at);

-- ============================================================================
-- 9. 系统配置表
-- ============================================================================

CREATE TABLE IF NOT EXISTS system_config (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  config_key VARCHAR(100) NOT NULL UNIQUE,
  config_value TEXT NULL,
  config_type ENUM('string', 'number', 'boolean', 'json') NOT NULL DEFAULT 'string',
  description VARCHAR(255) NULL,
  updated_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_system_config_key ON system_config(config_key);

-- 初始化系统配置
INSERT INTO system_config (config_key, config_value, config_type, description) VALUES
('maintenance_mode', 'false', 'boolean', '系统维护模式'),
('max_requests_per_minute', '60', 'number', '每分钟最大请求数'),
('login_max_attempts', '5', 'number', '登录最大尝试次数'),
('login_lockout_minutes', '30', 'number', '登录锁定时间（分钟）'),
('session_timeout_minutes', '1440', 'number', '会话超时时间（分钟）'),
('password_min_length', '8', 'number', '密码最小长度'),
('password_require_uppercase', 'true', 'boolean', '密码需要大写字母'),
('password_require_lowercase', 'true', 'boolean', '密码需要小写字母'),
('password_require_number', 'true', 'boolean', '密码需要数字'),
('password_require_special', 'false', 'boolean', '密码需要特殊字符'),
('data_retention_days', '365', 'number', '数据保留天数'),
('audit_log_retention_days', '180', 'number', '审计日志保留天数'),
('notification_retry_max', '3', 'number', '通知最大重试次数'),
('appointment_cancellation_limit_hours', '24', 'number', '预约取消限制时间（小时）')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- ============================================================================
-- 迁移完成提示
-- ============================================================================

SELECT '安全优化迁移脚本执行完成！' AS message;
