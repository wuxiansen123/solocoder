CREATE DATABASE IF NOT EXISTS user_behavior_analytics;
\c user_behavior_analytics;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    unified_user_id VARCHAR(64) NOT NULL UNIQUE,
    anonymous_ids TEXT[] DEFAULT '{}',
    user_ids TEXT[] DEFAULT '{}',
    register_source VARCHAR(64),
    register_time TIMESTAMP,
    last_active_time TIMESTAMP,
    total_visits INTEGER DEFAULT 0,
    total_duration_seconds INTEGER DEFAULT 0,
    properties JSONB DEFAULT '{}',
    tags TEXT[] DEFAULT '{}',
    status VARCHAR(16) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_unified_user_id ON users(unified_user_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_tags ON users USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_users_properties ON users USING GIN(properties);

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_name VARCHAR(128) NOT NULL,
    user_id VARCHAR(64),
    anonymous_id VARCHAR(64),
    properties JSONB DEFAULT '{}',
    device JSONB DEFAULT '{}',
    page JSONB DEFAULT '{}',
    client_ip VARCHAR(45),
    event_time TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) PARTITION BY RANGE (created_at);

CREATE TABLE IF NOT EXISTS events_2024 PARTITION OF events
    FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');
CREATE TABLE IF NOT EXISTS events_2025 PARTITION OF events
    FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');

CREATE INDEX IF NOT EXISTS idx_events_event_name ON events(event_name);
CREATE INDEX IF NOT EXISTS idx_events_user_id ON events(user_id);
CREATE INDEX IF NOT EXISTS idx_events_anonymous_id ON events(anonymous_id);
CREATE INDEX IF NOT EXISTS idx_events_event_time ON events(event_time);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at);
CREATE INDEX IF NOT EXISTS idx_events_properties ON events USING GIN(properties);

CREATE TABLE IF NOT EXISTS event_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL UNIQUE,
    display_name VARCHAR(128) NOT NULL,
    description TEXT,
    properties_schema JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_event_definitions_name ON event_definitions(name);

CREATE TABLE IF NOT EXISTS funnels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL DEFAULT '[]',
    time_window_minutes INTEGER DEFAULT 60,
    creator_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_funnels_creator_id ON funnels(creator_id);

CREATE TABLE IF NOT EXISTS cohorts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL,
    description TEXT,
    rules JSONB NOT NULL DEFAULT '[]',
    estimated_count INTEGER DEFAULT 0,
    status VARCHAR(16) DEFAULT 'draft',
    auto_refresh BOOLEAN DEFAULT FALSE,
    refresh_interval_hours INTEGER DEFAULT 24,
    creator_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cohorts_status ON cohorts(status);
CREATE INDEX IF NOT EXISTS idx_cohorts_creator_id ON cohorts(creator_id);

CREATE TABLE IF NOT EXISTS cohort_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cohort_id UUID NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
    user_id VARCHAR(64) NOT NULL,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expired_at TIMESTAMP,
    UNIQUE(cohort_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_cohort_members_cohort_id ON cohort_members(cohort_id);
CREATE INDEX IF NOT EXISTS idx_cohort_members_user_id ON cohort_members(user_id);

CREATE TABLE IF NOT EXISTS api_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(64) NOT NULL UNIQUE,
    email VARCHAR(128) NOT NULL UNIQUE,
    password_hash VARCHAR(256) NOT NULL,
    role VARCHAR(16) DEFAULT 'user',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_api_users_username ON api_users(username);
CREATE INDEX IF NOT EXISTS idx_api_users_email ON api_users(email);

CREATE TABLE IF NOT EXISTS derived_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL,
    display_name VARCHAR(128) NOT NULL,
    description TEXT,
    formula TEXT NOT NULL,
    dependencies TEXT[] DEFAULT '{}',
    unit VARCHAR(32) DEFAULT '',
    type VARCHAR(16) DEFAULT 'ratio',
    alert_config JSONB DEFAULT '{}',
    creator_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_metrics_name ON derived_metrics(name);

CREATE TABLE IF NOT EXISTS experiments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL,
    description TEXT,
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    status VARCHAR(16) DEFAULT 'draft',
    creator_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_experiments_status ON experiments(status);

CREATE TABLE IF NOT EXISTS experiment_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    experiment_id UUID NOT NULL REFERENCES experiments(id) ON DELETE CASCADE,
    name VARCHAR(128) NOT NULL,
    description TEXT,
    group_type VARCHAR(16) DEFAULT 'treatment',
    user_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_experiment_groups_experiment_id ON experiment_groups(experiment_id);

CREATE TABLE IF NOT EXISTS experiment_user_mappings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    experiment_id UUID NOT NULL REFERENCES experiments(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES experiment_groups(id) ON DELETE CASCADE,
    unified_user_id VARCHAR(64) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_mappings_experiment ON experiment_user_mappings(experiment_id, unified_user_id);
CREATE INDEX IF NOT EXISTS idx_user_mappings_group ON experiment_user_mappings(group_id);

CREATE TABLE IF NOT EXISTS dashboards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL,
    description TEXT,
    metric_ids UUID[] DEFAULT '{}',
    layout JSONB DEFAULT '{}',
    creator_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_dashboards_creator_id ON dashboards(creator_id);

CREATE TABLE IF NOT EXISTS anomaly_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_id UUID,
    metric_name VARCHAR(128) NOT NULL,
    current_value DOUBLE PRECISION NOT NULL,
    expected_value DOUBLE PRECISION,
    deviation_percentage DOUBLE PRECISION,
    anomaly_type VARCHAR(16) DEFAULT 'spike',
    severity VARCHAR(16) DEFAULT 'warning',
    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(32) DEFAULT 'unacknowledged',
    resolved_by UUID,
    resolved_at TIMESTAMP,
    note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_anomaly_metric ON anomaly_events(metric_id);
CREATE INDEX IF NOT EXISTS idx_anomaly_status ON anomaly_events(status);
CREATE INDEX IF NOT EXISTS idx_anomaly_detected_at ON anomaly_events(detected_at);

CREATE TABLE IF NOT EXISTS export_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL,
    type VARCHAR(16) DEFAULT 'csv',
    config JSONB DEFAULT '{}',
    cron_schedule VARCHAR(64),
    emails TEXT[] DEFAULT '{}',
    is_enabled BOOLEAN DEFAULT FALSE,
    last_executed_at TIMESTAMP,
    creator_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_export_tasks_enabled ON export_tasks(is_enabled);
CREATE INDEX IF NOT EXISTS idx_export_tasks_creator ON export_tasks(creator_id);

CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    unified_user_id VARCHAR(64) NOT NULL,
    session_start TIMESTAMP NOT NULL,
    session_end TIMESTAMP NOT NULL,
    duration_seconds INTEGER DEFAULT 0,
    event_count INTEGER DEFAULT 0,
    device_type VARCHAR(64),
    entry_page VARCHAR(256),
    exit_page VARCHAR(256),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(unified_user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_start ON sessions(session_start);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_event_definitions_updated_at BEFORE UPDATE ON event_definitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_funnels_updated_at BEFORE UPDATE ON funnels
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cohorts_updated_at BEFORE UPDATE ON cohorts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_api_users_updated_at BEFORE UPDATE ON api_users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_experiments_updated_at BEFORE UPDATE ON experiments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_dashboards_updated_at BEFORE UPDATE ON dashboards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_export_metrics_updated_at BEFORE UPDATE ON export_tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS funnel_pending_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    funnel_id UUID NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
    unified_user_id VARCHAR(64) NOT NULL,
    missing_step_index INTEGER NOT NULL,
    detected_event_time TIMESTAMP NOT NULL,
    window_start TIMESTAMP NOT NULL,
    window_end TIMESTAMP NOT NULL,
    status VARCHAR(16) DEFAULT 'pending',
    recheck_count INTEGER DEFAULT 0,
    last_rechecked_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_funnel_pending_funnel ON funnel_pending_users(funnel_id, status);
CREATE INDEX IF NOT EXISTS idx_funnel_pending_user ON funnel_pending_users(unified_user_id);
CREATE INDEX IF NOT EXISTS idx_funnel_pending_status ON funnel_pending_users(status);

CREATE TABLE IF NOT EXISTS cohort_calculation_temp (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cohort_id UUID NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL,
    unified_user_id VARCHAR(64) NOT NULL,
    matched_rules TEXT[] DEFAULT '{}',
    calculation_stage VARCHAR(32) DEFAULT 'events',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cohort_temp_cohort ON cohort_calculation_temp(cohort_id, batch_id);
CREATE INDEX IF NOT EXISTS idx_cohort_temp_batch ON cohort_calculation_temp(batch_id);
CREATE INDEX IF NOT EXISTS idx_cohort_temp_user ON cohort_calculation_temp(unified_user_id);

CREATE TABLE IF NOT EXISTS cohort_calculation_batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cohort_id UUID NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
    status VARCHAR(16) DEFAULT 'running',
    stage VARCHAR(32) DEFAULT 'initializing',
    total_users_estimated INTEGER DEFAULT 0,
    total_users_processed INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cohort_batches_cohort ON cohort_calculation_batches(cohort_id);
CREATE INDEX IF NOT EXISTS idx_cohort_batches_status ON cohort_calculation_batches(status);

ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS last_calculation_error TEXT;
ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS last_successful_calculation TIMESTAMP;
