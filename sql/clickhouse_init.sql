CREATE DATABASE IF NOT EXISTS user_behavior_analytics;

USE user_behavior_analytics;

CREATE TABLE IF NOT EXISTS user_events
(
    event_id String,
    event_name String,
    user_id String,
    anonymous_id String,
    properties String,
    device String,
    page String,
    client_ip String,
    event_time DateTime,
    created_at DateTime DEFAULT now()
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(event_time)
ORDER BY (event_time, event_name, user_id)
TTL event_time + INTERVAL 1 YEAR
SETTINGS index_granularity = 8192;

CREATE TABLE IF NOT EXISTS user_profiles
(
    unified_user_id String,
    anonymous_ids Array(String),
    user_ids Array(String),
    register_source String,
    register_time DateTime,
    last_active_time DateTime,
    total_visits UInt32,
    total_duration_seconds UInt32,
    properties String,
    tags Array(String),
    status String,
    created_at DateTime DEFAULT now(),
    updated_at DateTime DEFAULT now()
)
ENGINE = ReplacingMergeTree(updated_at)
ORDER BY unified_user_id
SETTINGS index_granularity = 8192;

CREATE TABLE IF NOT EXISTS funnel_results
(
    funnel_id String,
    cohort_id String,
    dimension_value String,
    step_index UInt32,
    step_name String,
    user_count UInt64,
    conversion_rate Float64,
    drop_off_rate Float64,
    period_start DateTime,
    period_end DateTime,
    created_at DateTime DEFAULT now()
)
ENGINE = MergeTree()
ORDER BY (funnel_id, period_start, step_index)
SETTINGS index_granularity = 8192;

CREATE TABLE IF NOT EXISTS retention_results
(
    cohort_date Date,
    cohort_size UInt32,
    day_0 UInt32,
    day_1 UInt32,
    day_3 UInt32,
    day_7 UInt32,
    day_14 UInt32,
    day_30 UInt32,
    cohort_id String,
    dimension_value String,
    created_at DateTime DEFAULT now()
)
ENGINE = MergeTree()
ORDER BY (cohort_date, cohort_id)
SETTINGS index_granularity = 8192;

CREATE TABLE IF NOT EXISTS event_aggregations
(
    event_name String,
    aggregation_type String,
    group_by_dimension String,
    dimension_value String,
    time_bucket DateTime,
    value Float64,
    count UInt64,
    created_at DateTime DEFAULT now()
)
ENGINE = SummingMergeTree((value, count))
ORDER BY (event_name, aggregation_type, group_by_dimension, dimension_value, time_bucket)
SETTINGS index_granularity = 8192;

CREATE TABLE IF NOT EXISTS experiment_user_mappings
(
    experiment_id String,
    group_id String,
    unified_user_id String,
    created_at DateTime DEFAULT now()
)
ENGINE = MergeTree()
ORDER BY (experiment_id, unified_user_id)
SETTINGS index_granularity = 8192;

CREATE TABLE IF NOT EXISTS metric_values
(
    metric_id String,
    metric_name String,
    time_bucket DateTime,
    value Float64,
    created_at DateTime DEFAULT now()
)
ENGINE = MergeTree()
ORDER BY (metric_id, time_bucket)
SETTINGS index_granularity = 8192;
