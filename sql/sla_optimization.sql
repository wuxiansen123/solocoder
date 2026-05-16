-- SLA日报查询性能优化脚本

-- 1. 创建复合覆盖索引
-- 这个索引包含查询常用的所有字段，避免回表查询
CREATE INDEX IF NOT EXISTS idx_sla_date_task_covering 
ON sla_daily_stats (stat_date, task_id) 
INCLUDE (avg_latency, min_tps, avg_tps, consistency_pass_rate);

-- 2. 为分区表做准备
-- 首先检查是否已经是分区表，如果不是则需要迁移数据
-- 注意：以下是分区表创建的参考SQL，实际应用中需要数据迁移

-- 创建按月份分区的父表（如果需要重新创建）
-- 先备份现有数据
-- CREATE TABLE sla_daily_stats_backup AS TABLE sla_daily_stats;

-- 删除旧表（备份后执行）
-- DROP TABLE IF EXISTS sla_daily_stats;

-- 创建新的分区父表
-- CREATE TABLE sla_daily_stats (
--     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
--     task_id UUID NOT NULL REFERENCES sync_tasks(id) ON DELETE CASCADE,
--     stat_date DATE NOT NULL,
--     avg_latency NUMERIC DEFAULT 0,
--     min_tps NUMERIC DEFAULT 0,
--     max_tps NUMERIC DEFAULT 0,
--     avg_tps NUMERIC DEFAULT 0,
--     consistency_pass_rate NUMERIC DEFAULT 100,
--     total_violations INT DEFAULT 0,
--     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE(task_id, stat_date)
-- ) PARTITION BY RANGE (stat_date);

-- 3. 为当前和未来几个月创建分区
-- 2024年分区示例
-- CREATE TABLE sla_daily_stats_2024_01 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
-- CREATE TABLE sla_daily_stats_2024_02 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
-- CREATE TABLE sla_daily_stats_2024_03 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-03-01') TO ('2024-04-01');
-- CREATE TABLE sla_daily_stats_2024_04 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-04-01') TO ('2024-05-01');
-- CREATE TABLE sla_daily_stats_2024_05 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-05-01') TO ('2024-06-01');
-- CREATE TABLE sla_daily_stats_2024_06 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-06-01') TO ('2024-07-01');
-- CREATE TABLE sla_daily_stats_2024_07 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-07-01') TO ('2024-08-01');
-- CREATE TABLE sla_daily_stats_2024_08 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-08-01') TO ('2024-09-01');
-- CREATE TABLE sla_daily_stats_2024_09 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-09-01') TO ('2024-10-01');
-- CREATE TABLE sla_daily_stats_2024_10 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-10-01') TO ('2024-11-01');
-- CREATE TABLE sla_daily_stats_2024_11 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-11-01') TO ('2024-12-01');
-- CREATE TABLE sla_daily_stats_2024_12 PARTITION OF sla_daily_stats
--   FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');

-- 4. 将备份数据恢复到新的分区表
-- INSERT INTO sla_daily_stats SELECT * FROM sla_daily_stats_backup;

-- 5. 在分区表上创建索引
-- CREATE INDEX idx_sla_daily_stats_date ON sla_daily_stats(stat_date);
-- CREATE INDEX idx_sla_date_task_covering ON sla_daily_stats (stat_date, task_id) INCLUDE (avg_latency, min_tps, avg_tps, consistency_pass_rate);

-- 6. 创建物化视图（可选，用于进一步优化聚合查询）
-- CREATE MATERIALIZED VIEW mv_sla_monthly_stats AS
-- SELECT
--     task_id,
--     DATE_TRUNC('month', stat_date) AS month_date,
--     AVG(avg_latency) AS avg_latency_monthly,
--     MIN(min_tps) AS min_tps_monthly,
--     MAX(max_tps) AS max_tps_monthly,
--     AVG(avg_tps) AS avg_tps_monthly,
--     AVG(consistency_pass_rate) AS consistency_pass_rate_monthly,
--     SUM(total_violations) AS total_violations_monthly
-- FROM sla_daily_stats
-- GROUP BY task_id, DATE_TRUNC('month', stat_date);

-- 创建索引加速物化视图
-- CREATE INDEX idx_mv_sla_monthly_task_date ON mv_sla_monthly_stats(task_id, month_date);

-- 刷新物化视图的函数
-- CREATE OR REPLACE FUNCTION refresh_sla_mv()
-- RETURNS VOID AS $$
-- BEGIN
--     REFRESH MATERIALIZED VIEW mv_sla_monthly_stats;
-- END;
-- $$ LANGUAGE plpgsql;

-- 7. 历史数据归档相关SQL优化提示：
-- 对于超过1年的SLA数据可以考虑归档到单独的归档表
-- CREATE TABLE sla_daily_stats_archive AS
-- PARTITION BY RANGE (stat_date);

-- 移动旧数据到归档表的示例
-- WITH moved_rows AS (
--     DELETE FROM sla_daily_stats
--     WHERE stat_date < CURRENT_DATE - INTERVAL '1 year'
--     RETURNING *
-- )
-- INSERT INTO sla_daily_stats_archive
-- SELECT * FROM moved_rows;
