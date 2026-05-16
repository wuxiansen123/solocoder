CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    role VARCHAR(20) DEFAULT 'viewer' CHECK (role IN ('admin', 'owner', 'approver', 'viewer')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE apps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    owner_id UUID REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    health_status VARCHAR(20) DEFAULT 'unknown' CHECK (health_status IN ('healthy', 'degraded', 'offline', 'unknown')),
    last_publish_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE app_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) DEFAULT 'viewer' CHECK (role IN ('admin', 'owner', 'approver', 'viewer')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, user_id)
);

CREATE TABLE environments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL CHECK (name IN ('dev', 'test', 'staging', 'prod')),
    deployment_regions JSONB DEFAULT '[]',
    parent_env_id UUID REFERENCES environments(id) ON DELETE SET NULL,
    requires_approval BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, name)
);

CREATE TABLE deployment_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    tags JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(env_id, name)
);

CREATE TABLE config_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, name)
);

CREATE TABLE config_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    group_id UUID REFERENCES config_groups(id) ON DELETE SET NULL,
    key VARCHAR(255) NOT NULL,
    value TEXT,
    value_type VARCHAR(20) DEFAULT 'string' CHECK (value_type IN ('string', 'int', 'float', 'bool', 'json', 'yaml', 'properties')),
    description TEXT,
    validation_rules JSONB DEFAULT '{}',
    is_sensitive BOOLEAN DEFAULT false,
    tags JSONB DEFAULT '[]',
    version INTEGER DEFAULT 1,
    created_by_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, env_id, key)
);

CREATE TABLE config_releases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    version VARCHAR(50) NOT NULL,
    release_type VARCHAR(20) DEFAULT 'full' CHECK (release_type IN ('full', 'gray', 'rollback')),
    config_snapshot JSONB NOT NULL,
    change_diff JSONB DEFAULT '[]',
    approval_status VARCHAR(20) DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    approver_id UUID REFERENCES users(id),
    approval_comment TEXT,
    approved_at TIMESTAMP WITH TIME ZONE,
    publisher_id UUID REFERENCES users(id),
    publish_status VARCHAR(20) DEFAULT 'releasing' CHECK (publish_status IN ('releasing', 'released', 'rolling_back', 'rolled_back')),
    gray_percent INTEGER DEFAULT 100 CHECK (gray_percent BETWEEN 0 AND 100),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE push_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    release_id UUID REFERENCES config_releases(id) ON DELETE CASCADE,
    instance_id VARCHAR(255) NOT NULL,
    deployment_group_id UUID REFERENCES deployment_groups(id),
    pushed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'timeout')),
    error_message TEXT,
    received_version VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operator_id UUID REFERENCES users(id),
    operation_type VARCHAR(50) NOT NULL,
    app_id UUID REFERENCES apps(id),
    env_id UUID REFERENCES environments(id),
    operation_details JSONB DEFAULT '{}',
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE webhook_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    url TEXT NOT NULL,
    secret VARCHAR(255) NOT NULL,
    events JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE webhook_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    webhook_id UUID REFERENCES webhook_configs(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL,
    status_code INTEGER,
    response_body TEXT,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    error_message TEXT
);

CREATE INDEX idx_apps_owner_id ON apps(owner_id);
CREATE INDEX idx_app_members_app_id ON app_members(app_id);
CREATE INDEX idx_app_members_user_id ON app_members(user_id);
CREATE INDEX idx_environments_app_id ON environments(app_id);
CREATE INDEX idx_environments_parent_env_id ON environments(parent_env_id);
CREATE INDEX idx_config_items_app_env ON config_items(app_id, env_id);
CREATE INDEX idx_config_items_key ON config_items(key);
CREATE INDEX idx_config_releases_app_env ON config_releases(app_id, env_id);
CREATE INDEX idx_config_releases_version ON config_releases(version);
CREATE INDEX idx_push_logs_release_id ON push_logs(release_id);
CREATE INDEX idx_push_logs_instance_id ON push_logs(instance_id);
CREATE INDEX idx_audit_logs_operator_id ON audit_logs(operator_id);
CREATE INDEX idx_audit_logs_app_id ON audit_logs(app_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX idx_webhook_configs_app_id ON webhook_configs(app_id);

-- =========================================
-- 配置模板与合规基线
-- =========================================
CREATE TABLE config_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    app_type VARCHAR(50) NOT NULL,
    config_items JSONB NOT NULL DEFAULT '[]',
    version VARCHAR(20) DEFAULT '1.0.0',
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'deprecated')),
    created_by_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE template_bindings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    template_id UUID REFERENCES config_templates(id) ON DELETE CASCADE,
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    template_version VARCHAR(20) NOT NULL,
    sync_strategy VARCHAR(20) DEFAULT 'manual' CHECK (sync_strategy IN ('auto', 'manual')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(template_id, app_id)
);

CREATE TABLE compliance_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    template_id UUID REFERENCES config_templates(id),
    compliance_rate DECIMAL(5,2) NOT NULL,
    non_compliant_items JSONB NOT NULL DEFAULT '[]',
    scan_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 配置漂移检测与自愈
-- =========================================
CREATE TABLE config_drifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    instance_id VARCHAR(255) NOT NULL,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    config_key VARCHAR(255) NOT NULL,
    expected_value TEXT,
    actual_value TEXT,
    drift_type VARCHAR(20) NOT NULL CHECK (drift_type IN ('value', 'extra', 'missing')),
    detection_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'detected' CHECK (status IN ('detected', 'resolved', 'ignored')),
    resolution_time TIMESTAMP WITH TIME ZONE,
    resolved_by_id UUID REFERENCES users(id),
    self_healing_attempted BOOLEAN DEFAULT false,
    self_healing_result VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE instance_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    instance_id VARCHAR(255) NOT NULL,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    config_snapshot JSONB NOT NULL,
    snapshot_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE self_healing_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    strategy VARCHAR(20) DEFAULT 'manual' CHECK (strategy IN ('auto', 'approval', 'ignore')),
    drift_types JSONB DEFAULT '["value", "extra", "missing"]',
    max_attempts INTEGER DEFAULT 3,
    cooldown_minutes INTEGER DEFAULT 60,
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, env_id)
);

-- =========================================
-- Kubernetes ConfigMap集成
-- =========================================
CREATE TABLE k8s_clusters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    api_server_url VARCHAR(255) NOT NULL,
    kube_config TEXT NOT NULL,
    version VARCHAR(50),
    status VARCHAR(20) DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error')),
    last_heartbeat TIMESTAMP WITH TIME ZONE,
    namespace_selector VARCHAR(255) DEFAULT '*',
    sync_interval_seconds INTEGER DEFAULT 30,
    created_by_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE k8s_configmap_bindings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cluster_id UUID REFERENCES k8s_clusters(id) ON DELETE CASCADE,
    namespace VARCHAR(100) NOT NULL,
    configmap_name VARCHAR(255) NOT NULL,
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    sync_mode VARCHAR(20) DEFAULT 'bidirectional' CHECK (sync_mode IN ('push_only', 'pull_only', 'bidirectional')),
    last_sync_time TIMESTAMP WITH TIME ZONE,
    sync_status VARCHAR(20) DEFAULT 'idle' CHECK (sync_status IN ('idle', 'syncing', 'conflict', 'error')),
    conflict_resolution VARCHAR(20) DEFAULT 'last_write' CHECK (conflict_resolution IN ('last_write', 'config_center_wins', 'k8s_wins')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(cluster_id, namespace, configmap_name)
);

CREATE TABLE k8s_sync_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    binding_id UUID REFERENCES k8s_configmap_bindings(id) ON DELETE CASCADE,
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('to_k8s', 'from_k8s')),
    sync_type VARCHAR(20) NOT NULL CHECK (sync_type IN ('full', 'incremental')),
    changes JSONB DEFAULT '[]',
    status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'conflict')),
    conflict_details JSONB,
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 配置依赖与影响面分析
-- =========================================
CREATE TABLE config_dependencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    config_key VARCHAR(255) NOT NULL,
    dependent_app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    dependent_config_key VARCHAR(255),
    dependency_type VARCHAR(20) NOT NULL CHECK (dependency_type IN ('hard', 'soft', 'reference')),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, env_id, config_key, dependent_app_id, dependent_config_key)
);

CREATE TABLE change_risk_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    config_keys JSONB NOT NULL,
    affected_apps JSONB DEFAULT '[]',
    affected_instances INTEGER DEFAULT 0,
    risk_level VARCHAR(10) DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
    risk_score DECIMAL(5,2),
    risk_factors JSONB DEFAULT '[]',
    requires_approval BOOLEAN DEFAULT false,
    assessed_by_id UUID REFERENCES users(id),
    assessed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 密钥管理与Vault集成
-- =========================================
CREATE TABLE secret_rotation_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    config_key VARCHAR(255) NOT NULL,
    rotation_period_days INTEGER DEFAULT 90,
    last_rotation_time TIMESTAMP WITH TIME ZONE,
    next_rotation_time TIMESTAMP WITH TIME ZONE,
    rotation_strategy VARCHAR(20) DEFAULT 'auto' CHECK (rotation_strategy IN ('auto', 'manual')),
    keep_old_versions INTEGER DEFAULT 5,
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, config_key)
);

CREATE TABLE secret_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    config_key VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL,
    encrypted_value TEXT NOT NULL,
    vault_path VARCHAR(255),
    created_by_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, config_key, version)
);

CREATE TABLE temporary_access_grants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    config_key VARCHAR(255) NOT NULL,
    granted_by_id UUID REFERENCES users(id) NOT NULL,
    granted_to_id UUID REFERENCES users(id) NOT NULL,
    reason TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked BOOLEAN DEFAULT false,
    revoked_by_id UUID REFERENCES users(id),
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE secret_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operator_id UUID REFERENCES users(id),
    operation_type VARCHAR(50) NOT NULL CHECK (operation_type IN ('read', 'write', 'rotate', 'grant_access', 'revoke_access')),
    app_id UUID REFERENCES apps(id),
    config_key VARCHAR(255),
    client_ip VARCHAR(50),
    user_agent TEXT,
    operation_details JSONB DEFAULT '{}',
    success BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 多集群配置一致性管理
-- =========================================
CREATE TABLE cluster_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    created_by_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE group_clusters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    group_id UUID REFERENCES cluster_groups(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    k8s_cluster_id UUID REFERENCES k8s_clusters(id) ON DELETE SET NULL,
    is_base BOOLEAN DEFAULT false,
    override_config JSONB DEFAULT '{}',
    sync_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(group_id, env_id)
);

CREATE TABLE consistency_check_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    group_id UUID REFERENCES cluster_groups(id) ON DELETE CASCADE,
    baseline_config JSONB NOT NULL,
    cluster_statuses JSONB NOT NULL,
    overall_consistency_rate DECIMAL(5,2) NOT NULL,
    check_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE batch_sync_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    group_id UUID REFERENCES cluster_groups(id) ON DELETE CASCADE,
    config_keys JSONB NOT NULL,
    phase_strategy JSONB NOT NULL,
    current_phase INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'paused', 'completed', 'failed')),
    results JSONB DEFAULT '[]',
    started_by_id UUID REFERENCES users(id),
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 新增索引
-- =========================================
CREATE INDEX idx_config_templates_app_type ON config_templates(app_type);
CREATE INDEX idx_config_templates_status ON config_templates(status);
CREATE INDEX idx_template_bindings_app_id ON template_bindings(app_id);
CREATE INDEX idx_compliance_reports_app_id ON compliance_reports(app_id);
CREATE INDEX idx_compliance_reports_scan_time ON compliance_reports(scan_time);

CREATE INDEX idx_config_drifts_app_id ON config_drifts(app_id);
CREATE INDEX idx_config_drifts_instance_id ON config_drifts(instance_id);
CREATE INDEX idx_config_drifts_status ON config_drifts(status);
CREATE INDEX idx_instance_snapshots_app_instance ON instance_snapshots(app_id, instance_id);

CREATE INDEX idx_k8s_clusters_status ON k8s_clusters(status);
CREATE INDEX idx_k8s_configmap_bindings_app_env ON k8s_configmap_bindings(app_id, env_id);
CREATE INDEX idx_k8s_sync_logs_binding_id ON k8s_sync_logs(binding_id);
CREATE INDEX idx_k8s_sync_logs_created_at ON k8s_sync_logs(created_at);

CREATE INDEX idx_config_dependencies_app_id ON config_dependencies(app_id);
CREATE INDEX idx_config_dependencies_dependent_app ON config_dependencies(dependent_app_id);

CREATE INDEX idx_secret_rotation_policies_app_id ON secret_rotation_policies(app_id);
CREATE INDEX idx_secret_versions_app_key ON secret_versions(app_id, config_key);
CREATE INDEX idx_secret_audit_logs_created_at ON secret_audit_logs(created_at);

CREATE INDEX idx_group_clusters_group_id ON group_clusters(group_id);
CREATE INDEX idx_consistency_check_reports_group_id ON consistency_check_reports(group_id);

-- =========================================
-- 预置配置模板
-- =========================================
INSERT INTO config_templates (name, description, app_type, config_items, version, status) VALUES
('Spring Boot 微服务模板', 'Spring Boot应用标准配置模板，包含数据库、缓存、日志等常用配置', 'spring-boot',
 '[
    {"key": "server.port", "valueType": "int", "defaultValue": "8080", "required": true, "description": "服务端口号", "rules": {"min": 1, "max": 65535}},
    {"key": "spring.datasource.url", "valueType": "string", "required": true, "description": "数据库连接URL", "rules": {"pattern": "^jdbc:(mysql|postgresql|oracle):.*$"}},
    {"key": "spring.datasource.username", "valueType": "string", "required": true, "description": "数据库用户名"},
    {"key": "spring.datasource.password", "valueType": "string", "required": true, "description": "数据库密码", "isSensitive": true},
    {"key": "spring.redis.host", "valueType": "string", "defaultValue": "localhost", "required": false, "description": "Redis主机地址"},
    {"key": "spring.redis.port", "valueType": "int", "defaultValue": "6379", "required": false, "description": "Redis端口", "rules": {"min": 1, "max": 65535}},
    {"key": "logging.level.root", "valueType": "string", "defaultValue": "INFO", "required": false, "description": "根日志级别", "rules": {"enum": ["TRACE", "DEBUG", "INFO", "WARN", "ERROR"]}},
    {"key": "spring.profiles.active", "valueType": "string", "defaultValue": "dev", "required": false, "description": "激活的Profile"}
 ]', '1.0.0', 'published'),

('Node.js 应用模板', 'Node.js应用标准配置模板，包含服务端口、环境变量、日志配置等', 'nodejs',
 '[
    {"key": "PORT", "valueType": "int", "defaultValue": "3000", "required": true, "description": "服务端口号", "rules": {"min": 1, "max": 65535}},
    {"key": "NODE_ENV", "valueType": "string", "defaultValue": "development", "required": true, "description": "运行环境", "rules": {"enum": ["development", "test", "staging", "production"]}},
    {"key": "LOG_LEVEL", "valueType": "string", "defaultValue": "info", "required": false, "description": "日志级别", "rules": {"enum": ["trace", "debug", "info", "warn", "error"]}},
    {"key": "DB_HOST", "valueType": "string", "defaultValue": "localhost", "required": false, "description": "数据库主机地址"},
    {"key": "DB_PORT", "valueType": "int", "defaultValue": "5432", "required": false, "description": "数据库端口"},
    {"key": "DB_NAME", "valueType": "string", "required": false, "description": "数据库名称"},
    {"key": "DB_USER", "valueType": "string", "required": false, "description": "数据库用户名"},
    {"key": "DB_PASSWORD", "valueType": "string", "required": false, "description": "数据库密码", "isSensitive": true},
    {"key": "REDIS_URL", "valueType": "string", "required": false, "description": "Redis连接URL"}
 ]', '1.0.0', 'published'),

('Nginx 配置模板', 'Nginx反向代理和Web服务器配置模板', 'nginx',
 '[
    {"key": "worker_processes", "valueType": "string", "defaultValue": "auto", "required": true, "description": "工作进程数"},
    {"key": "worker_connections", "valueType": "int", "defaultValue": "1024", "required": true, "description": "每个进程的最大连接数", "rules": {"min": 1, "max": 65535}},
    {"key": "keepalive_timeout", "valueType": "int", "defaultValue": "65", "required": true, "description": "长连接超时时间(秒)", "rules": {"min": 0}},
    {"key": "client_max_body_size", "valueType": "string", "defaultValue": "10m", "required": false, "description": "客户端请求体最大大小"},
    {"key": "gzip", "valueType": "string", "defaultValue": "on", "required": false, "description": "是否启用Gzip压缩", "rules": {"enum": ["on", "off"]}},
    {"key": "proxy_connect_timeout", "valueType": "int", "defaultValue": "60", "required": false, "description": "代理连接超时时间(秒)"},
    {"key": "proxy_send_timeout", "valueType": "int", "defaultValue": "60", "required": false, "description": "代理发送超时时间(秒)"},
    {"key": "proxy_read_timeout", "valueType": "int", "defaultValue": "60", "required": false, "description": "代理读取超时时间(秒)"}
 ]', '1.0.0', 'published');

INSERT INTO users (username, email, password_hash, full_name, role)
VALUES ('admin', 'admin@config-center.com', '$2a$10$YourHashedPasswordHere', 'System Admin', 'admin');

-- =========================================
-- 核心引擎重构 - 增量存储与事务
-- =========================================

-- 发布变更项表 - 增量存储每次发布的配置变更
CREATE TABLE config_release_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    release_id UUID REFERENCES config_releases(id) ON DELETE CASCADE,
    config_key VARCHAR(255) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    operation_type VARCHAR(10) NOT NULL CHECK (operation_type IN ('add', 'update', 'delete')),
    value_type VARCHAR(20),
    is_sensitive BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 基线快照表 - 定期合并的全量快照
CREATE TABLE config_baseline_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    baseline_version VARCHAR(50) NOT NULL,
    from_version VARCHAR(50) NOT NULL,
    to_version VARCHAR(50) NOT NULL,
    config_snapshot JSONB NOT NULL,
    snapshot_size INTEGER NOT NULL,
    is_compressed BOOLEAN DEFAULT false,
    compressed_data BYTEA,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, env_id, baseline_version)
);

-- 发布事务表 - 两阶段提交事务记录
CREATE TABLE release_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    release_id UUID REFERENCES config_releases(id) ON DELETE CASCADE,
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    transaction_status VARCHAR(20) NOT NULL CHECK (transaction_status IN ('preparing', 'prepared', 'committing', 'committed', 'rolling_back', 'rolled_back', 'failed')),
    phase VARCHAR(20) NOT NULL CHECK (phase IN ('prepare', 'commit', 'compensate')),
    current_step INTEGER DEFAULT 0,
    total_steps INTEGER DEFAULT 0,
    step_details JSONB DEFAULT '[]',
    prepare_log JSONB DEFAULT '{}',
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 缓存统计信息表
CREATE TABLE cache_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cache_key VARCHAR(255) NOT NULL,
    cache_type VARCHAR(50) NOT NULL,
    hit_count BIGINT DEFAULT 0,
    miss_count BIGINT DEFAULT 0,
    total_latency_ms BIGINT DEFAULT 0,
    last_hit_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(cache_key, cache_type)
);

-- 长轮询连接统计表
CREATE TABLE long_poll_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID REFERENCES environments(id) ON DELETE CASCADE,
    channel_key VARCHAR(255) NOT NULL,
    active_connections INTEGER DEFAULT 0,
    total_connections BIGINT DEFAULT 0,
    messages_published BIGINT DEFAULT 0,
    messages_delivered BIGINT DEFAULT 0,
    last_activity_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, env_id, channel_key)
);

-- 性能指标表
CREATE TABLE performance_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_name VARCHAR(100) NOT NULL,
    metric_type VARCHAR(50) NOT NULL,
    p50_value DECIMAL(12,4),
    p95_value DECIMAL(12,4),
    p99_value DECIMAL(12,4),
    avg_value DECIMAL(12,4),
    max_value DECIMAL(12,4),
    min_value DECIMAL(12,4),
    sample_count INTEGER DEFAULT 0,
    time_window_seconds INTEGER DEFAULT 60,
    measured_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 新增索引
-- =========================================
CREATE INDEX idx_config_release_items_release_id ON config_release_items(release_id);
CREATE INDEX idx_config_release_items_config_key ON config_release_items(config_key);
CREATE INDEX idx_config_baseline_snapshots_app_env ON config_baseline_snapshots(app_id, env_id);
CREATE INDEX idx_config_baseline_snapshots_version ON config_baseline_snapshots(baseline_version);
CREATE INDEX idx_release_transactions_release_id ON release_transactions(release_id);
CREATE INDEX idx_release_transactions_status ON release_transactions(transaction_status);
CREATE INDEX idx_cache_metrics_cache_key ON cache_metrics(cache_key);
CREATE INDEX idx_long_poll_metrics_channel_key ON long_poll_metrics(channel_key);
CREATE INDEX idx_performance_metrics_name ON performance_metrics(metric_name);
CREATE INDEX idx_performance_metrics_measured_at ON performance_metrics(measured_at);
