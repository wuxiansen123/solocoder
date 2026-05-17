CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('admin', 'user')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE form_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    "order" INTEGER DEFAULT 0,
    parent_id UUID REFERENCES form_categories(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE form_tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL,
    color VARCHAR(20) DEFAULT '#1890ff',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE form_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category_id UUID REFERENCES form_categories(id) ON DELETE SET NULL,
    schema JSONB NOT NULL DEFAULT '{}'::jsonb,
    version INTEGER DEFAULT 1,
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    layout JSONB NOT NULL DEFAULT '{"labelPosition": "top", "labelWidth": 100, "columnCount": 1}'::jsonb,
    submit_config JSONB NOT NULL DEFAULT '{"limitPerUser": null, "startTime": null, "endTime": null, "confirmMessage": "提交成功", "redirectUrl": null}'::jsonb,
    permission JSONB NOT NULL DEFAULT '{"submitRoles": [], "viewRoles": [], "adminRoles": []}'::jsonb,
    compiled_validator JSONB,
    clean_rules JSONB,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE form_category_relations (
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    category_id UUID REFERENCES form_categories(id) ON DELETE CASCADE,
    PRIMARY KEY (form_id, category_id)
);

CREATE TABLE form_tag_relations (
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    tag_id UUID REFERENCES form_tags(id) ON DELETE CASCADE,
    PRIMARY KEY (form_id, tag_id)
);

CREATE TABLE form_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    form_id UUID NOT NULL,
    form_version INTEGER DEFAULT 1,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    submitter_ip VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_form_submissions_form_id ON form_submissions(form_id);
CREATE INDEX idx_form_submissions_data ON form_submissions USING GIN (data jsonb_path_ops);
CREATE INDEX idx_form_submissions_created_at ON form_submissions(created_at);

CREATE TABLE form_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    submission_id UUID REFERENCES form_submissions(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL CHECK (action IN ('create', 'update', 'delete', 'publish', 'submit', 'view', 'rollback')),
    operator_id UUID REFERENCES users(id) ON DELETE SET NULL,
    detail JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_form_audit_logs_form_id ON form_audit_logs(form_id);
CREATE INDEX idx_form_audit_logs_created_at ON form_audit_logs(created_at);

CREATE TABLE export_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    format VARCHAR(10) NOT NULL CHECK (format IN ('csv', 'excel')),
    file_url VARCHAR(500),
    filters JSONB,
    total_rows INTEGER DEFAULT 0,
    error_message TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- ============ 表单版本管理 ============
CREATE TABLE form_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    schema JSONB NOT NULL DEFAULT '{}'::jsonb,
    layout JSONB,
    submit_config JSONB,
    permission JSONB,
    change_log TEXT,
    published_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_form_versions_form_id ON form_versions(form_id);
CREATE INDEX idx_form_versions_version ON form_versions(form_id, version);

-- ============ 审批流程引擎 ============
CREATE TABLE approval_flows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    flow_definition JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_enabled BOOLEAN DEFAULT true,
    version INTEGER DEFAULT 1,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_approval_flows_form_id ON approval_flows(form_id);

CREATE TABLE approval_nodes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    flow_id UUID REFERENCES approval_flows(id) ON DELETE CASCADE,
    node_key VARCHAR(100) NOT NULL,
    name VARCHAR(100) NOT NULL,
    node_type VARCHAR(20) NOT NULL CHECK (node_type IN ('start', 'approver', 'cc', 'condition', 'end')),
    approver_config JSONB,
    timeout_config JSONB,
    reject_target_node_id UUID,
    condition_expression TEXT,
    "order" INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_approval_nodes_flow_id ON approval_nodes(flow_id);

CREATE TABLE approval_instances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    flow_id UUID REFERENCES approval_flows(id) ON DELETE CASCADE,
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    submission_id UUID REFERENCES form_submissions(id) ON DELETE CASCADE,
    current_node_id UUID REFERENCES approval_nodes(id),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'approved', 'rejected', 'transferred')),
    initiator_id UUID REFERENCES users(id) ON DELETE SET NULL,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_approval_instances_form_id ON approval_instances(form_id);
CREATE INDEX idx_approval_instances_submission_id ON approval_instances(submission_id);
CREATE INDEX idx_approval_instances_status ON approval_instances(status);

CREATE TABLE approval_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    instance_id UUID REFERENCES approval_instances(id) ON DELETE CASCADE,
    node_id UUID REFERENCES approval_nodes(id),
    approver_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(20) NOT NULL CHECK (action IN ('approve', 'reject', 'transfer', 'add_sign', 'cc', 'auto_approve')),
    comment TEXT,
    signature_image VARCHAR(500),
    is_signed BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_approval_records_instance_id ON approval_records(instance_id);
CREATE INDEX idx_approval_records_approver_id ON approval_records(approver_id);

CREATE TABLE approval_candidates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    instance_id UUID REFERENCES approval_instances(id) ON DELETE CASCADE,
    node_id UUID REFERENCES approval_nodes(id),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    has_voted BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============ Webhook集成 ============
CREATE TABLE webhook_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    form_id UUID REFERENCES form_definitions(id) ON DELETE CASCADE,
    event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('form_submit', 'data_update', 'data_delete', 'approval_change')),
    target_url VARCHAR(500) NOT NULL,
    http_method VARCHAR(10) DEFAULT 'POST' CHECK (http_method IN ('POST', 'PUT', 'PATCH')),
    headers JSONB,
    signing_key VARCHAR(200),
    retry_config JSONB DEFAULT '{"maxRetries": 3, "retryIntervalSeconds": 60}'::jsonb,
    is_enabled BOOLEAN DEFAULT true,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_webhook_configs_form_id ON webhook_configs(form_id);
CREATE INDEX idx_webhook_configs_event_type ON webhook_configs(event_type);

CREATE TABLE webhook_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    webhook_id UUID REFERENCES webhook_configs(id) ON DELETE CASCADE,
    event_type VARCHAR(30),
    request_url VARCHAR(500),
    request_method VARCHAR(10),
    request_headers JSONB,
    request_body JSONB,
    response_status INTEGER,
    response_body TEXT,
    retry_count INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'retrying')),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_webhook_logs_webhook_id ON webhook_logs(webhook_id);
CREATE INDEX idx_webhook_logs_status ON webhook_logs(status);
CREATE INDEX idx_webhook_logs_created_at ON webhook_logs(created_at);

-- ============ 表单模板市场 ============
CREATE TABLE form_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL CHECK (category IN ('hr', 'admin', 'finance', 'tech', 'other')),
    schema JSONB NOT NULL DEFAULT '{}'::jsonb,
    layout JSONB,
    preview_image VARCHAR(500),
    usage_count INTEGER DEFAULT 0,
    is_public BOOLEAN DEFAULT true,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_form_templates_category ON form_templates(category);

-- ============ 初始化数据 ============
INSERT INTO users (username, email, password_hash, full_name, role) VALUES
('admin', 'admin@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '系统管理员', 'admin');

-- 预置模板
INSERT INTO form_templates (name, description, category, schema) VALUES
('员工入职申请表', '用于新员工入职流程申请，收集基本信息和入职材料', 'hr', '{
  "title": "员工入职申请表",
  "type": "object",
  "required": ["name", "email", "department", "position"],
  "properties": {
    "name": {"type": "string", "title": "姓名", "x-type": "input"},
    "email": {"type": "string", "title": "邮箱", "x-type": "input", "format": "email"},
    "phone": {"type": "string", "title": "手机号", "x-type": "input"},
    "department": {"type": "string", "title": "部门", "x-type": "select", "enum": ["技术部", "产品部", "运营部", "人力资源", "财务部", "市场部"]},
    "position": {"type": "string", "title": "职位", "x-type": "input"},
    "entryDate": {"type": "string", "title": "入职日期", "x-type": "date"},
    "idCard": {"type": "string", "title": "身份证号", "x-type": "input"},
    "emergencyContact": {"type": "string", "title": "紧急联系人", "x-type": "input"},
    "emergencyPhone": {"type": "string", "title": "紧急联系电话", "x-type": "input"},
    "remark": {"type": "string", "title": "备注", "x-type": "textarea"}
  }
}'),
('报销申请单', '用于日常费用报销申请，支持多级审批流程', 'finance', '{
  "title": "报销申请单",
  "type": "object",
  "required": ["amount", "expenseType", "expenseDate"],
  "properties": {
    "title": {"type": "string", "title": "报销事由", "x-type": "input"},
    "amount": {"type": "number", "title": "报销金额", "x-type": "number"},
    "expenseType": {"type": "string", "title": "费用类型", "x-type": "select", "enum": ["差旅费", "办公费", "招待费", "交通费", "通讯费", "其他"]},
    "expenseDate": {"type": "string", "title": "费用日期", "x-type": "date"},
    "department": {"type": "string", "title": "部门", "x-type": "select", "enum": ["技术部", "产品部", "运营部", "人力资源", "财务部", "市场部"]},
    "description": {"type": "string", "title": "费用说明", "x-type": "textarea"},
    "attachment": {"type": "string", "title": "发票附件", "x-type": "upload"}
  }
}'),
('用章申请表', '用于公司公章、合同章、财务章等用章申请', 'admin', '{
  "title": "用章申请表",
  "type": "object",
  "required": ["stampType", "fileCount", "matter"],
  "properties": {
    "stampType": {"type": "string", "title": "印章类型", "x-type": "select", "enum": ["公章", "合同专用章", "财务专用章", "法人章", "部门章"]},
    "fileCount": {"type": "number", "title": "文件份数", "x-type": "number"},
    "matter": {"type": "string", "title": "用章事由", "x-type": "textarea"},
    "fileName": {"type": "string", "title": "文件名称", "x-type": "input"},
    "department": {"type": "string", "title": "申请部门", "x-type": "select", "enum": ["技术部", "产品部", "运营部", "人力资源", "财务部", "市场部"]},
    "isUrgent": {"type": "boolean", "title": "加急", "x-type": "switch"},
    "remark": {"type": "string", "title": "备注", "x-type": "textarea"}
  }
}'),
('办公用品领用申请', '用于员工领用办公文具和设备', 'admin', '{
  "title": "办公用品领用申请",
  "type": "object",
  "properties": {
    "department": {"type": "string", "title": "部门", "x-type": "select", "enum": ["技术部", "产品部", "运营部", "人力资源", "财务部", "市场部"]},
    "items": {"type": "array", "title": "领用物品", "x-type": "subform", "items": {
      "type": "object",
      "properties": {
        "itemName": {"type": "string", "title": "物品名称"},
        "spec": {"type": "string", "title": "规格型号"},
        "quantity": {"type": "number", "title": "数量"},
        "unit": {"type": "string", "title": "单位"}
      }
    }},
    "purpose": {"type": "string", "title": "用途说明", "x-type": "textarea"},
    "expectedDate": {"type": "string", "title": "期望领用日期", "x-type": "date"}
  }
}'),
('服务器资源申请', '用于申请云服务器、数据库、存储等IT资源', 'tech', '{
  "title": "服务器资源申请表",
  "type": "object",
  "required": ["resourceType", "envType", "usage"],
  "properties": {
    "resourceType": {"type": "string", "title": "资源类型", "x-type": "select", "enum": ["云服务器", "数据库", "对象存储", "CDN", "负载均衡", "其他"]},
    "envType": {"type": "string", "title": "环境类型", "x-type": "select", "enum": ["开发环境", "测试环境", "预发布环境", "生产环境"]},
    "usage": {"type": "string", "title": "用途说明", "x-type": "textarea"},
    "cpu": {"type": "string", "title": "CPU配置", "x-type": "select", "enum": ["1核", "2核", "4核", "8核", "16核"]},
    "memory": {"type": "string", "title": "内存配置", "x-type": "select", "enum": ["2GB", "4GB", "8GB", "16GB", "32GB"]},
    "disk": {"type": "string", "title": "磁盘大小", "x-type": "select", "enum": ["40GB", "100GB", "200GB", "500GB", "1TB"]},
    "expectedStartDate": {"type": "string", "title": "期望开始日期", "x-type": "date"},
    "expectedEndDate": {"type": "string", "title": "期望结束日期（可选）", "x-type": "date"},
    "applicant": {"type": "string", "title": "申请人", "x-type": "input"},
    "department": {"type": "string", "title": "所属部门", "x-type": "select", "enum": ["技术部", "产品部", "运营部", "人力资源", "财务部", "市场部"]},
    "projectName": {"type": "string", "title": "所属项目", "x-type": "input"}
  }
}'),
('请假申请单', '用于员工请假申请，支持年假、病假、事假等类型', 'hr', '{
  "title": "请假申请单",
  "type": "object",
  "required": ["leaveType", "startDate", "endDate", "leaveDays"],
  "properties": {
    "leaveType": {"type": "string", "title": "请假类型", "x-type": "select", "enum": ["年假", "病假", "事假", "婚假", "产假", "陪产假", "丧假", "调休", "其他"]},
    "startDate": {"type": "string", "title": "开始日期", "x-type": "date"},
    "endDate": {"type": "string", "title": "结束日期", "x-type": "date"},
    "leaveDays": {"type": "number", "title": "请假天数", "x-type": "number"},
    "startTime": {"type": "string", "title": "开始时间", "x-type": "time"},
    "endTime": {"type": "string", "title": "结束时间", "x-type": "time"},
    "reason": {"type": "string", "title": "请假事由", "x-type": "textarea"},
    "workHandover": {"type": "string", "title": "工作交接人", "x-type": "input"},
    "emergencyContact": {"type": "string", "title": "紧急联系方式", "x-type": "input"}
  }
}');

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_form_definitions_updated_at BEFORE UPDATE ON form_definitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_form_submissions_updated_at BEFORE UPDATE ON form_submissions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_approval_flows_updated_at BEFORE UPDATE ON approval_flows
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_webhook_configs_updated_at BEFORE UPDATE ON webhook_configs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_form_templates_updated_at BEFORE UPDATE ON form_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
