-- =========================================
-- 配置管理中心核心引擎重构 - 数据库迁移脚本
-- 执行时间: 2026-05-16
-- =========================================

-- =========================================
-- 1. 增量存储引擎 - 发布变更项表
-- =========================================
CREATE TABLE config_release_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    release_id UUID NOT NULL REFERENCES config_releases(id) ON DELETE CASCADE,
    config_key VARCHAR(255) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    operation_type VARCHAR(20) NOT NULL CHECK (operation_type IN ('add', 'update', 'delete')),
    value_type VARCHAR(20),
    is_sensitive BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_config_release_items_release_id ON config_release_items(release_id);
CREATE INDEX idx_config_release_items_config_key ON config_release_items(config_key);

-- =========================================
-- 2. 基线快照表（用于增量合并）
-- =========================================
CREATE TABLE config_baseline_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
    baseline_version VARCHAR(50) NOT NULL,
    from_version VARCHAR(50) NOT NULL,
    to_version VARCHAR(50) NOT NULL,
    config_snapshot JSONB NOT NULL,
    is_compressed BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, env_id, baseline_version)
);

CREATE INDEX idx_config_baseline_snapshots_app_env ON config_baseline_snapshots(app_id, env_id);
CREATE INDEX idx_config_baseline_snapshots_version ON config_baseline_snapshots(baseline_version);

-- =========================================
-- 3. 发布事务表 - 两阶段提交事务记录
-- =========================================
CREATE TABLE release_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
    version VARCHAR(50) NOT NULL,
    transaction_status VARCHAR(20) NOT NULL CHECK (transaction_status IN ('preparing', 'prepared', 'committing', 'committed', 'failed', 'rollback')),
    phase VARCHAR(20) NOT NULL CHECK (phase IN ('prepare', 'commit', 'compensate')),
    current_step INTEGER DEFAULT 0,
    total_steps INTEGER DEFAULT 0,
    error_message TEXT,
    prepare_snapshot JSONB,
    change_items JSONB,
    locked_by VARCHAR(100),
    locked_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_release_transactions_app_env ON release_transactions(app_id, env_id);
CREATE INDEX idx_release_transactions_status ON release_transactions(transaction_status);
CREATE INDEX idx_release_transactions_version ON release_transactions(version);

-- =========================================
-- 4. 发布步骤执行日志
-- =========================================
CREATE TABLE release_step_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID NOT NULL REFERENCES release_transactions(id) ON DELETE CASCADE,
    step_name VARCHAR(100) NOT NULL,
    step_status VARCHAR(20) NOT NULL CHECK (step_status IN ('pending', 'running', 'success', 'failed', 'rolled_back')),
    step_order INTEGER NOT NULL,
    executed_at TIMESTAMP WITH TIME ZONE,
    duration_ms INTEGER,
    error_message TEXT,
    rollback_info JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_release_step_logs_transaction_id ON release_step_logs(transaction_id);

-- =========================================
-- 5. 修改config_releases表 - 添加基线标志
-- =========================================
ALTER TABLE config_releases ADD COLUMN IF NOT EXISTS is_baseline BOOLEAN DEFAULT false;
ALTER TABLE config_releases ADD COLUMN IF NOT EXISTS compression_version INTEGER DEFAULT 0;

-- =========================================
-- 6. 配置继承缓存表（可选的持久化缓存）
-- =========================================
CREATE TABLE config_inheritance_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
    env_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
    merged_config JSONB NOT NULL,
    cache_version INTEGER NOT NULL DEFAULT 1,
    inherited_from_envs JSONB,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(app_id, env_id)
);

CREATE INDEX idx_config_inheritance_cache_app_env ON config_inheritance_cache(app_id, env_id);
CREATE INDEX idx_config_inheritance_cache_expires ON config_inheritance_cache(expires_at);

-- =========================================
-- 7. 长轮询连接统计表 - 监控使用
-- =========================================
CREATE TABLE long_polling_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID REFERENCES apps(id) ON DELETE SET NULL,
    env VARCHAR(50),
    active_connections INTEGER DEFAULT 0,
    total_requests BIGINT DEFAULT 0,
    timeout_count BIGINT DEFAULT 0,
    notify_count BIGINT DEFAULT 0,
    avg_response_time_ms DECIMAL(10,2),
    stat_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_long_polling_stats_time ON long_polling_stats(stat_time);
CREATE INDEX idx_long_polling_stats_app ON long_polling_stats(app_id);

-- =========================================
-- 数据迁移说明
-- =========================================
-- 1. 对于已有的config_releases记录，需要创建对应的config_release_items
-- 2. 每10个版本创建一个基线快照
-- 3. 超过30天的旧版本快照可以标记为压缩状态
--
-- 示例迁移（手动执行）:
-- INSERT INTO config_release_items (release_id, config_key, old_value, new_value, operation_type)
-- SELECT id, key, null as old_value, value as new_value, 'add'
-- FROM config_releases, jsonb_each_text(config_snapshot);
