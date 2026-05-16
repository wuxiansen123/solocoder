-- 创建数据库
CREATE DATABASE IF NOT EXISTS im_platform;

\c im_platform;

-- 启用UUID扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id BIGINT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nickname VARCHAR(50),
    avatar_url VARCHAR(255),
    department_id BIGINT,
    position VARCHAR(100),
    status VARCHAR(20) DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'away')),
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 部门表
CREATE TABLE IF NOT EXISTS departments (
    id BIGINT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    parent_id BIGINT,
    leader_id BIGINT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES departments(id) ON DELETE SET NULL,
    FOREIGN KEY (leader_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 联系人表
CREATE TABLE IF NOT EXISTS contacts (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    contact_user_id BIGINT NOT NULL,
    group_name VARCHAR(50) DEFAULT '默认分组',
    remark_name VARCHAR(50),
    is_blocked BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, contact_user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (contact_user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 用户设置表
CREATE TABLE IF NOT EXISTS user_settings (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    setting_key VARCHAR(50) NOT NULL,
    setting_value JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 会话表
CREATE TABLE IF NOT EXISTS conversations (
    id BIGINT PRIMARY KEY,
    type VARCHAR(20) NOT NULL CHECK (type IN ('private', 'group')),
    name VARCHAR(100),
    avatar_url VARCHAR(255),
    last_message_id BIGINT,
    last_message_time TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 会话成员表
CREATE TABLE IF NOT EXISTS conversation_members (
    id BIGINT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    unread_count INTEGER DEFAULT 0,
    is_pinned BOOLEAN DEFAULT false,
    is_muted BOOLEAN DEFAULT false,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_read_at TIMESTAMP,
    UNIQUE (conversation_id, user_id),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 群组表
CREATE TABLE IF NOT EXISTS groups (
    id BIGINT PRIMARY KEY,
    conversation_id BIGINT NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    avatar_url VARCHAR(255),
    announcement TEXT,
    owner_id BIGINT NOT NULL,
    max_members INTEGER DEFAULT 500,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'dissolved')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 群组成员表
CREATE TABLE IF NOT EXISTS group_members (
    id BIGINT PRIMARY KEY,
    group_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    role VARCHAR(20) DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
    mute_expire_at TIMESTAMP,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (group_id, user_id),
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 消息表
CREATE TABLE IF NOT EXISTS messages (
    id BIGINT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    sender_id BIGINT NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('text', 'image', 'file', 'voice', 'video', 'location', 'system', 'reply')),
    content JSONB NOT NULL,
    reference_message_id BIGINT,
    edit_history JSONB,
    status VARCHAR(20) DEFAULT 'sent' CHECK (status IN ('sending', 'sent', 'delivered', 'read', 'failed', 'deleted')),
    client_msg_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (reference_message_id) REFERENCES messages(id) ON DELETE SET NULL
);

-- 消息归档表
CREATE TABLE IF NOT EXISTS messages_archive (
    id BIGINT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    sender_id BIGINT NOT NULL,
    type VARCHAR(20) NOT NULL,
    content JSONB NOT NULL,
    reference_message_id BIGINT,
    edit_history JSONB,
    status VARCHAR(20),
    client_msg_id VARCHAR(100),
    created_at TIMESTAMP NOT NULL,
    archived_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 离线消息表
CREATE TABLE IF NOT EXISTS offline_messages (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
);

-- 文件表
CREATE TABLE IF NOT EXISTS files (
    id BIGINT PRIMARY KEY,
    message_id BIGINT,
    user_id BIGINT NOT NULL,
    filename VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    storage_path VARCHAR(255) NOT NULL,
    thumbnail_path VARCHAR(255),
    md5_hash VARCHAR(32),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- API应用表
CREATE TABLE IF NOT EXISTS api_apps (
    id BIGINT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    app_key VARCHAR(64) UNIQUE NOT NULL,
    app_secret_hash VARCHAR(255) NOT NULL,
    permissions JSONB,
    webhook_url VARCHAR(255),
    status VARCHAR(20) DEFAULT 'enabled' CHECK (status IN ('enabled', 'disabled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 机器人用户表
CREATE TABLE IF NOT EXISTS bot_users (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    bot_name VARCHAR(100) NOT NULL,
    description TEXT,
    avatar_url VARCHAR(255),
    webhook_url VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Webhook事件日志表
CREATE TABLE IF NOT EXISTS webhook_logs (
    id BIGINT PRIMARY KEY,
    app_id BIGINT NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
    retry_count INTEGER DEFAULT 0,
    last_retry_at TIMESTAMP,
    response TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (app_id) REFERENCES api_apps(id) ON DELETE CASCADE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_users_department_id ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);

CREATE INDEX IF NOT EXISTS idx_departments_parent_id ON departments(parent_id);

CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_contact_user_id ON contacts(contact_user_id);

CREATE INDEX IF NOT EXISTS idx_conversation_members_user_id ON conversation_members(user_id);
CREATE INDEX IF NOT EXISTS idx_conversation_members_conversation_id ON conversation_members(conversation_id);

CREATE INDEX IF NOT EXISTS idx_groups_owner_id ON groups(owner_id);

CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members(user_id);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_type ON messages(type);

-- 全文搜索索引
CREATE INDEX IF NOT EXISTS idx_messages_content_search ON messages USING GIN (to_tsvector('simple', content->>'text'));

CREATE INDEX IF NOT EXISTS idx_messages_archive_created_at ON messages_archive(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_archive_conversation_id ON messages_archive(conversation_id);

CREATE INDEX IF NOT EXISTS idx_offline_messages_user_id ON offline_messages(user_id);

CREATE INDEX IF NOT EXISTS idx_files_user_id ON files(user_id);
CREATE INDEX IF NOT EXISTS idx_files_message_id ON files(message_id);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_app_id ON webhook_logs(app_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_status ON webhook_logs(status);

-- 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为需要的表创建更新时间触发器
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_departments_updated_at BEFORE UPDATE ON departments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_settings_updated_at BEFORE UPDATE ON user_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_groups_updated_at BEFORE UPDATE ON groups FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON messages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_api_apps_updated_at BEFORE UPDATE ON api_apps FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 通话日志表
CREATE TABLE IF NOT EXISTS call_logs (
    id BIGINT PRIMARY KEY,
    type VARCHAR(20) NOT NULL CHECK (type IN ('audio', 'video', 'conference')),
    caller_id BIGINT NOT NULL,
    participant_ids JSONB NOT NULL,
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    duration INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'calling' CHECK (status IN ('calling', 'ringing', 'connected', 'missed', 'ended', 'rejected')),
    recording_url VARCHAR(255),
    quality_stats JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (caller_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 消息表情回应表
CREATE TABLE IF NOT EXISTS message_reactions (
    id BIGINT PRIMARY KEY,
    message_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    emoji VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (message_id, user_id, emoji),
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 话题线程回复表
CREATE TABLE IF NOT EXISTS thread_replies (
    id BIGINT PRIMARY KEY,
    root_message_id BIGINT NOT NULL,
    parent_reply_id BIGINT,
    sender_id BIGINT NOT NULL,
    content JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (root_message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_reply_id) REFERENCES thread_replies(id) ON DELETE SET NULL,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 置顶消息表
CREATE TABLE IF NOT EXISTS pinned_messages (
    id BIGINT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    pinned_by BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (conversation_id, message_id),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (pinned_by) REFERENCES users(id) ON DELETE CASCADE
);

-- 表情包表
CREATE TABLE IF NOT EXISTS emoji_packs (
    id BIGINT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    enterprise_id BIGINT,
    emojis JSONB,
    type VARCHAR(20) DEFAULT 'custom' CHECK (type IN ('system', 'custom')),
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'disabled')),
    created_by BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 用户收藏表情表
CREATE TABLE IF NOT EXISTS user_favorite_emojis (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    emoji_identifier VARCHAR(100) NOT NULL,
    sort_order INTEGER DEFAULT 0,
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, emoji_identifier),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 表情使用统计表
CREATE TABLE IF NOT EXISTS emoji_usage_stats (
    id BIGINT PRIMARY KEY,
    emoji_identifier VARCHAR(100) NOT NULL UNIQUE,
    usage_count INTEGER DEFAULT 0,
    last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 审计日志表
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT PRIMARY KEY,
    operator_id BIGINT,
    operation_type VARCHAR(50) NOT NULL,
    target_type VARCHAR(50),
    target_id BIGINT,
    details JSONB,
    ip_address VARCHAR(50),
    user_agent VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (operator_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 合规配置表
CREATE TABLE IF NOT EXISTS compliance_configs (
    id BIGINT PRIMARY KEY,
    enterprise_id BIGINT DEFAULT 0,
    sensitive_words JSONB,
    whitelist_user_ids JSONB,
    message_retention_days INTEGER DEFAULT 180,
    audit_scope VARCHAR(20) DEFAULT 'all' CHECK (audit_scope IN ('all', 'internal_only', 'external_only')),
    enabled_features JSONB,
    updated_by BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 机器人表
CREATE TABLE IF NOT EXISTS bots (
    id BIGINT PRIMARY KEY,
    api_app_id BIGINT NOT NULL UNIQUE,
    user_id BIGINT NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    avatar_url VARCHAR(255),
    commands JSONB,
    permissions JSONB,
    webhook_url VARCHAR(255),
    webhook_secret VARCHAR(255),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    rate_limit INTEGER DEFAULT 60,
    created_by BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (api_app_id) REFERENCES api_apps(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 用户设备表
CREATE TABLE IF NOT EXISTS user_devices (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    device_name VARCHAR(100),
    device_type VARCHAR(20) NOT NULL CHECK (device_type IN ('web', 'desktop', 'mobile', 'ios', 'android')),
    device_info JSONB,
    last_ip VARCHAR(50),
    last_login_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 日统计表
CREATE TABLE IF NOT EXISTS stats_daily (
    id BIGINT PRIMARY KEY,
    stat_date DATE NOT NULL UNIQUE,
    metric_name VARCHAR(50) NOT NULL,
    metric_value JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 导出任务表
CREATE TABLE IF NOT EXISTS export_tasks (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    export_type VARCHAR(50) NOT NULL,
    parameters JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    file_url VARCHAR(255),
    file_size BIGINT,
    error_message TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 为新表创建索引
CREATE INDEX IF NOT EXISTS idx_call_logs_caller_id ON call_logs(caller_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_status ON call_logs(status);
CREATE INDEX IF NOT EXISTS idx_call_logs_created_at ON call_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_message_reactions_message_id ON message_reactions(message_id);
CREATE INDEX IF NOT EXISTS idx_message_reactions_user_id ON message_reactions(user_id);

CREATE INDEX IF NOT EXISTS idx_thread_replies_root_message_id ON thread_replies(root_message_id);
CREATE INDEX IF NOT EXISTS idx_thread_replies_sender_id ON thread_replies(sender_id);
CREATE INDEX IF NOT EXISTS idx_thread_replies_created_at ON thread_replies(created_at);

CREATE INDEX IF NOT EXISTS idx_pinned_messages_conversation_id ON pinned_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_pinned_messages_message_id ON pinned_messages(message_id);

CREATE INDEX IF NOT EXISTS idx_emoji_packs_type ON emoji_packs(type);
CREATE INDEX IF NOT EXISTS idx_emoji_packs_status ON emoji_packs(status);

CREATE INDEX IF NOT EXISTS idx_user_favorite_emojis_user_id ON user_favorite_emojis(user_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_operator_id ON audit_logs(operator_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_operation_type ON audit_logs(operation_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_bots_status ON bots(status);

CREATE INDEX IF NOT EXISTS idx_user_devices_user_id ON user_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_user_devices_is_active ON user_devices(is_active);

CREATE INDEX IF NOT EXISTS idx_stats_daily_stat_date ON stats_daily(stat_date);
CREATE INDEX IF NOT EXISTS idx_stats_daily_metric_name ON stats_daily(metric_name);

CREATE INDEX IF NOT EXISTS idx_export_tasks_user_id ON export_tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_export_tasks_status ON export_tasks(status);

-- 为新表创建更新时间触发器
CREATE TRIGGER update_call_logs_updated_at BEFORE UPDATE ON call_logs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_thread_replies_updated_at BEFORE UPDATE ON thread_replies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_emoji_packs_updated_at BEFORE UPDATE ON emoji_packs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_emoji_usage_stats_updated_at BEFORE UPDATE ON emoji_usage_stats FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_compliance_configs_updated_at BEFORE UPDATE ON compliance_configs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_bots_updated_at BEFORE UPDATE ON bots FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_export_tasks_updated_at BEFORE UPDATE ON export_tasks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 插入初始超级管理员用户 (密码: admin123)
INSERT INTO users (id, username, email, password_hash, nickname, role, is_active)
VALUES (1, 'admin', 'admin@im.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '系统管理员', 'super_admin', true)
ON CONFLICT (id) DO NOTHING;

-- 插入默认合规配置
INSERT INTO compliance_configs (id, enterprise_id, sensitive_words, whitelist_user_ids, message_retention_days, audit_scope, enabled_features)
VALUES (1, 0, '[]'::jsonb, '[]'::jsonb, 180, 'all', '{"sensitive_word_filter": true, "message_audit": true, "data_export": true}'::jsonb)
ON CONFLICT (id) DO NOTHING;