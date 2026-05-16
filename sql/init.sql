CREATE DATABASE IF NOT EXISTS data_sync_platform;

\c data_sync_platform;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS data_sources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('mysql', 'postgresql', 'mongodb', 'elasticsearch', 'kafka', 'rabbitmq', 'http_api')),
    connection_config JSONB NOT NULL,
    pool_params JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error')),
    last_check_time TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_data_sources_type ON data_sources(type);
CREATE INDEX idx_data_sources_status ON data_sources(status);

CREATE TABLE IF NOT EXISTS sync_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    source_data_source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    target_data_source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    source_object_name VARCHAR(255) NOT NULL,
    target_object_name VARCHAR(255) NOT NULL,
    sync_type VARCHAR(20) NOT NULL CHECK (sync_type IN ('full', 'incremental', 'realtime_cdc')),
    field_mapping JSONB,
    transform_rules JSONB,
    schedule_config JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'idle' CHECK (status IN ('idle', 'running', 'paused', 'error', 'stopped')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sync_tasks_status ON sync_tasks(status);
CREATE INDEX idx_sync_tasks_sync_type ON sync_tasks(sync_type);
CREATE INDEX idx_sync_tasks_source_id ON sync_tasks(source_data_source_id);
CREATE INDEX idx_sync_tasks_target_id ON sync_tasks(target_data_source_id);

CREATE TABLE IF NOT EXISTS task_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP,
    total_rows BIGINT DEFAULT 0,
    success_rows BIGINT DEFAULT 0,
    failed_rows BIGINT DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_task_executions_task_id ON task_executions(task_id);
CREATE INDEX idx_task_executions_status ON task_executions(status);
CREATE INDEX idx_task_executions_start_time ON task_executions(start_time);

CREATE TABLE IF NOT EXISTS binlog_position (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    binlog_filename VARCHAR(255) NOT NULL,
    binlog_position BIGINT NOT NULL,
    gtid_set TEXT,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(task_id)
);

CREATE TABLE IF NOT EXISTS dead_letter_queue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    data JSONB NOT NULL,
    failure_reason TEXT NOT NULL,
    retry_count INT DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'retrying', 'resolved', 'failed')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_dead_letter_task_id ON dead_letter_queue(task_id);
CREATE INDEX idx_dead_letter_status ON dead_letter_queue(status);
CREATE INDEX idx_dead_letter_created_at ON dead_letter_queue(created_at);

CREATE TABLE IF NOT EXISTS alert_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    metric VARCHAR(50) NOT NULL CHECK (metric IN ('lag', 'tps', 'status')),
    operator VARCHAR(10) NOT NULL CHECK (operator IN ('>', '>=', '<', '<=', '=', '!=')),
    threshold NUMERIC NOT NULL,
    notification_type VARCHAR(20) NOT NULL CHECK (notification_type IN ('email', 'webhook')),
    notification_config JSONB,
    enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_alert_rules_enabled ON alert_rules(enabled);

CREATE TABLE IF NOT EXISTS alert_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_id UUID NOT NULL REFERENCES alert_rules(id) ON DELETE CASCADE,
    task_id UUID REFERENCES sync_tasks(id) ON DELETE SET NULL,
    trigger_value NUMERIC NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'triggered' CHECK (status IN ('triggered', 'acknowledged', 'resolved')),
    triggered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

CREATE INDEX idx_alert_events_status ON alert_events(status);
CREATE INDEX idx_alert_events_triggered_at ON alert_events(triggered_at);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_data_sources_updated_at BEFORE UPDATE ON data_sources
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sync_tasks_updated_at BEFORE UPDATE ON sync_tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_dead_letter_updated_at BEFORE UPDATE ON dead_letter_queue
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

INSERT INTO alert_rules (name, metric, operator, threshold, notification_type, notification_config, enabled) VALUES
('同步延迟告警', 'lag', '>', 5, 'email', '{"emails": ["admin@example.com"]}', true),
('TPS过低告警', 'tps', '<', 100, 'webhook', '{"url": "http://localhost:8080/webhook"}', true),
('任务异常告警', 'status', '=', 1, 'email', '{"emails": ["admin@example.com"]}', true);

-- 一致性校验任务表
CREATE TABLE IF NOT EXISTS consistency_checks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    check_type VARCHAR(20) NOT NULL CHECK (check_type IN ('row_count', 'full_data')),
    check_scope JSONB NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
    source_rows BIGINT DEFAULT 0,
    target_rows BIGINT DEFAULT 0,
    diff_rows BIGINT DEFAULT 0,
    source_only_rows BIGINT DEFAULT 0,
    target_only_rows BIGINT DEFAULT 0,
    data_mismatch_rows BIGINT DEFAULT 0,
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_consistency_checks_task_id ON consistency_checks(task_id);
CREATE INDEX idx_consistency_checks_status ON consistency_checks(status);
CREATE INDEX idx_consistency_checks_created_at ON consistency_checks(created_at);

-- 校验差异明细表
CREATE TABLE IF NOT EXISTS check_differences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    check_id UUID NOT NULL REFERENCES consistency_checks(id) ON DELETE CASCADE,
    diff_type VARCHAR(20) NOT NULL CHECK (diff_type IN ('source_only', 'target_only', 'data_mismatch')),
    primary_key_value TEXT NOT NULL,
    source_data JSONB,
    target_data JSONB,
    diff_fields JSONB,
    repaired BOOLEAN DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_check_differences_check_id ON check_differences(check_id);
CREATE INDEX idx_check_differences_diff_type ON check_differences(diff_type);
CREATE INDEX idx_check_differences_primary_key ON check_differences(primary_key_value);

-- 数据修复任务表
CREATE TABLE IF NOT EXISTS data_repairs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    check_id UUID NOT NULL REFERENCES consistency_checks(id) ON DELETE CASCADE,
    repair_type VARCHAR(20) NOT NULL CHECK (repair_type IN ('insert', 'delete', 'update', 'auto')),
    affected_rows BIGINT DEFAULT 0,
    success_rows BIGINT DEFAULT 0,
    failed_rows BIGINT DEFAULT 0,
    backup_table_name VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
    error_message TEXT,
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_data_repairs_check_id ON data_repairs(check_id);
CREATE INDEX idx_data_repairs_status ON data_repairs(status);

-- 数据血缘表
CREATE TABLE IF NOT EXISTS data_lineage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    target_table_name VARCHAR(255) NOT NULL,
    target_primary_key TEXT NOT NULL,
    source_data_source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    source_table_name VARCHAR(255) NOT NULL,
    source_primary_key TEXT NOT NULL,
    sync_task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    execution_batch_id UUID,
    change_type VARCHAR(20) CHECK (change_type IN ('insert', 'update', 'delete')),
    processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_data_lineage_target ON data_lineage(target_table_name, target_primary_key);
CREATE INDEX idx_data_lineage_source ON data_lineage(source_table_name, source_primary_key);
CREATE INDEX idx_data_lineage_task_id ON data_lineage(sync_task_id);
CREATE INDEX idx_data_lineage_processed_at ON data_lineage(processed_at);

-- 同步拓扑表
CREATE TABLE IF NOT EXISTS sync_topologies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    topology_type VARCHAR(20) NOT NULL CHECK (topology_type IN ('star', 'chain', 'bidirectional')),
    config JSONB NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'error')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sync_topologies_type ON sync_topologies(topology_type);

-- SLA策略表
CREATE TABLE IF NOT EXISTS sla_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    metric VARCHAR(50) NOT NULL CHECK (metric IN ('latency', 'tps', 'consistency')),
    threshold NUMERIC NOT NULL,
    evaluation_window_minutes INT NOT NULL DEFAULT 5,
    notification_level VARCHAR(20) NOT NULL CHECK (notification_level IN ('normal', 'warning', 'critical')),
    notifiers JSONB,
    enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sla_policies_task_id ON sla_policies(task_id);
CREATE INDEX idx_sla_policies_enabled ON sla_policies(enabled);

-- SLA违例记录表
CREATE TABLE IF NOT EXISTS sla_violations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    policy_id UUID NOT NULL REFERENCES sla_policies(id) ON DELETE CASCADE,
    task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    metric_value NUMERIC NOT NULL,
    violation_count INT NOT NULL DEFAULT 1,
    notified BOOLEAN DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

CREATE INDEX idx_sla_violations_task_id ON sla_violations(task_id);
CREATE INDEX idx_sla_violations_created_at ON sla_violations(created_at);

-- SLA每日统计表
CREATE TABLE IF NOT EXISTS sla_daily_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
    stat_date DATE NOT NULL,
    avg_latency NUMERIC DEFAULT 0,
    min_tps NUMERIC DEFAULT 0,
    max_tps NUMERIC DEFAULT 0,
    avg_tps NUMERIC DEFAULT 0,
    consistency_pass_rate NUMERIC DEFAULT 100,
    total_violations INT DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(task_id, stat_date)
);

CREATE INDEX idx_sla_daily_stats_date ON sla_daily_stats(stat_date);

-- 为sync_tasks添加灰度验证相关字段
ALTER TABLE sync_tasks ADD COLUMN IF NOT EXISTS shadow_target JSONB;

-- 创建触发器
CREATE TRIGGER update_consistency_checks_updated_at BEFORE UPDATE ON consistency_checks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_data_repairs_updated_at BEFORE UPDATE ON data_repairs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sync_topologies_updated_at BEFORE UPDATE ON sync_topologies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
