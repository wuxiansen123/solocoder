-- 企业培训管理系统 - 数据库初始化脚本（增强版）
-- PostgreSQL 12+

-- 启用必要的扩展
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";  -- 用于全文搜索

-- ==================== 用户与组织管理表 ====================

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    avatar_url VARCHAR(500),
    department_id UUID REFERENCES departments(id),
    position VARCHAR(100),
    role VARCHAR(20) NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'manager', 'employee')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);

-- 部门表
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES departments(id),
    manager_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_departments_parent ON departments(parent_id);
CREATE INDEX IF NOT EXISTS idx_departments_manager ON departments(manager_id);

-- ==================== 课程管理表 ====================

-- 课程分类表
CREATE TABLE IF NOT EXISTS course_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES course_categories(id),
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_categories_parent ON course_categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_sort ON course_categories(sort_order);

-- 课程表（增强版：支持直播类型）
CREATE TABLE IF NOT EXISTS courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(200) NOT NULL,
    description TEXT,
    category_id UUID REFERENCES course_categories(id),
    type VARCHAR(20) NOT NULL DEFAULT 'online' CHECK (type IN ('online', 'offline', 'live')),
    instructor_name VARCHAR(100),
    cover_url VARCHAR(500),
    duration_minutes INTEGER NOT NULL DEFAULT 0,
    credits INTEGER NOT NULL DEFAULT 0,
    applicable_positions TEXT[],
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_courses_category ON courses(category_id);
CREATE INDEX IF NOT EXISTS idx_courses_type ON courses(type);
CREATE INDEX IF NOT EXISTS idx_courses_status ON courses(status);
CREATE INDEX IF NOT EXISTS idx_courses_created_by ON courses(created_by);
CREATE INDEX IF NOT EXISTS idx_courses_created_at ON courses(created_at);

-- 课程章节表
CREATE TABLE IF NOT EXISTS course_sections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    type VARCHAR(20) NOT NULL DEFAULT 'video' CHECK (type IN ('video', 'document', 'quiz', 'text')),
    content_url VARCHAR(500),
    content TEXT,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_free BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sections_course ON course_sections(course_id);
CREATE INDEX IF NOT EXISTS idx_sections_sort ON course_sections(course_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_sections_type ON course_sections(type);

-- 线下课程场地与时间安排表
CREATE TABLE IF NOT EXISTS offline_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    venue VARCHAR(200) NOT NULL,
    address TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    max_participants INTEGER NOT NULL DEFAULT 50,
    current_participants INTEGER NOT NULL DEFAULT 0,
    instructor_name VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_offline_course ON offline_schedules(course_id);
CREATE INDEX IF NOT EXISTS idx_offline_time ON offline_schedules(start_time, end_time);

-- ==================== 培训计划管理表 ====================

-- 培训计划表
CREATE TABLE IF NOT EXISTS training_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    cover_url VARCHAR(500),
    course_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    required_course_count INTEGER NOT NULL DEFAULT 0,
    optional_course_count INTEGER NOT NULL DEFAULT 0,
    deadline TIMESTAMPTZ,
    is_periodic BOOLEAN NOT NULL DEFAULT false,
    period_cycle VARCHAR(20) CHECK (period_cycle IN ('monthly', 'quarterly', 'yearly')),
    target_departments UUID[],
    target_positions TEXT[],
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'ended')),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_training_status ON training_plans(status);
CREATE INDEX IF NOT EXISTS idx_training_deadline ON training_plans(deadline);
CREATE INDEX IF NOT EXISTS idx_training_created_by ON training_plans(created_by);
CREATE INDEX IF NOT EXISTS idx_training_course_ids ON training_plans USING GIN(course_ids);

-- ==================== 学员报名与学习追踪表 ====================

-- 报名表
CREATE TABLE IF NOT EXISTS enrollments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    training_plan_id UUID REFERENCES training_plans(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    enrollment_type VARCHAR(20) NOT NULL CHECK (enrollment_type IN ('self', 'assigned', 'batch')),
    enrolled_by UUID REFERENCES users(id),
    progress_percentage INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'in_progress', 'completed', 'expired', 'failed')),
    completed_at TIMESTAMPTZ,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (
        (training_plan_id IS NOT NULL AND course_id IS NULL) OR
        (training_plan_id IS NULL AND course_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_enrollments_user ON enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_training ON enrollments(training_plan_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON enrollments(status);
CREATE INDEX IF NOT EXISTS idx_enrollments_enrolled_at ON enrollments(enrolled_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_enrollments_unique_user_training ON enrollments(user_id, training_plan_id) WHERE training_plan_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_enrollments_unique_user_course ON enrollments(user_id, course_id) WHERE course_id IS NOT NULL;

-- 学习记录表
CREATE TABLE IF NOT EXISTS learning_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    section_id UUID NOT NULL REFERENCES course_sections(id) ON DELETE CASCADE,
    watched_duration_seconds INTEGER NOT NULL DEFAULT 0,
    total_duration_seconds INTEGER NOT NULL DEFAULT 0,
    completion_percentage INTEGER NOT NULL DEFAULT 0,
    is_completed BOOLEAN NOT NULL DEFAULT false,
    first_access_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_access_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_learning_user ON learning_records(user_id);
CREATE INDEX IF NOT EXISTS idx_learning_course ON learning_records(course_id);
CREATE INDEX IF NOT EXISTS idx_learning_section ON learning_records(section_id);
CREATE INDEX IF NOT EXISTS idx_learning_completed ON learning_records(is_completed);
CREATE INDEX IF NOT EXISTS idx_learning_last_access ON learning_records(last_access_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_learning_unique ON learning_records(user_id, section_id);

-- 学习进度总览表（缓存）
CREATE TABLE IF NOT EXISTS learning_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    total_sections INTEGER NOT NULL DEFAULT 0,
    completed_sections INTEGER NOT NULL DEFAULT 0,
    total_duration_seconds INTEGER NOT NULL DEFAULT 0,
    watched_duration_seconds INTEGER NOT NULL DEFAULT 0,
    progress_percentage INTEGER NOT NULL DEFAULT 0,
    is_completed BOOLEAN NOT NULL DEFAULT false,
    last_study_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_progress_user ON learning_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_progress_course ON learning_progress(course_id);
CREATE INDEX IF NOT EXISTS idx_progress_completed ON learning_progress(is_completed);
CREATE UNIQUE INDEX IF NOT EXISTS idx_progress_unique ON learning_progress(user_id, course_id);

-- ==================== 考试系统表 ====================

-- 题库表
CREATE TABLE IF NOT EXISTS question_banks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category_id UUID REFERENCES course_categories(id),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_banks_category ON question_banks(category_id);
CREATE INDEX IF NOT EXISTS idx_banks_created_by ON question_banks(created_by);

-- 试题表
CREATE TABLE IF NOT EXISTS exam_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bank_id UUID NOT NULL REFERENCES question_banks(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL CHECK (type IN ('single_choice', 'multiple_choice', 'judgment', 'short_answer')),
    difficulty VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
    content JSONB NOT NULL,
    answer JSONB NOT NULL,
    explanation TEXT,
    tags TEXT[],
    score INTEGER NOT NULL DEFAULT 10,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_questions_bank ON exam_questions(bank_id);
CREATE INDEX IF NOT EXISTS idx_questions_type ON exam_questions(type);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON exam_questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_tags ON exam_questions USING GIN(tags);

-- 考试表
CREATE TABLE IF NOT EXISTS exams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(200) NOT NULL,
    description TEXT,
    training_plan_id UUID REFERENCES training_plans(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    question_selection_rules JSONB NOT NULL,
    fixed_questions JSONB,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    passing_score INTEGER NOT NULL DEFAULT 60,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    enable_anti_cheating BOOLEAN NOT NULL DEFAULT true,
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'ended')),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_exams_training ON exams(training_plan_id);
CREATE INDEX IF NOT EXISTS idx_exams_course ON exams(course_id);
CREATE INDEX IF NOT EXISTS idx_exams_status ON exams(status);
CREATE INDEX IF NOT EXISTS idx_exams_created_by ON exams(created_by);

-- 考试记录表
CREATE TABLE IF NOT EXISTS exam_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    questions JSONB NOT NULL,
    answers JSONB,
    score INTEGER,
    is_passed BOOLEAN,
    is_submitted BOOLEAN NOT NULL DEFAULT false,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at TIMESTAMPTZ,
    graded_at TIMESTAMPTZ,
    graded_by UUID REFERENCES users(id),
    time_spent_seconds INTEGER,
    screen_switch_count INTEGER NOT NULL DEFAULT 0,
    is_cheating_suspected BOOLEAN NOT NULL DEFAULT false,
    cheating_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_attempts_exam ON exam_attempts(exam_id);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON exam_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_submitted ON exam_attempts(is_submitted);
CREATE INDEX IF NOT EXISTS idx_attempts_passed ON exam_attempts(is_passed);
CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_unique ON exam_attempts(exam_id, user_id, attempt_number);

-- ==================== 证书管理表 ====================

-- 证书模板表
CREATE TABLE IF NOT EXISTS certificate_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    background_url VARCHAR(500),
    layout_config JSONB NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 证书表
CREATE TABLE IF NOT EXISTS certificates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    certificate_number VARCHAR(50) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
    training_plan_id UUID REFERENCES training_plans(id) ON DELETE SET NULL,
    exam_id UUID REFERENCES exams(id) ON DELETE SET NULL,
    template_id UUID REFERENCES certificate_templates(id) ON DELETE SET NULL,
    certificate_type VARCHAR(20) NOT NULL CHECK (certificate_type IN ('completion', 'achievement', 'exam')),
    title VARCHAR(200) NOT NULL,
    issue_date DATE NOT NULL,
    expiry_date DATE,
    file_url VARCHAR(500),
    verification_code VARCHAR(64) NOT NULL UNIQUE,
    is_verified BOOLEAN NOT NULL DEFAULT true,
    issued_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_course ON certificates(course_id);
CREATE INDEX IF NOT EXISTS idx_certificates_training ON certificates(training_plan_id);
CREATE INDEX IF NOT EXISTS idx_certificates_number ON certificates(certificate_number);
CREATE INDEX IF NOT EXISTS idx_certificates_verification ON certificates(verification_code);
CREATE INDEX IF NOT EXISTS idx_certificates_issue_date ON certificates(issue_date);

-- ==================== 课程讨论与问答系统表 ====================

-- 课程讨论表
CREATE TABLE IF NOT EXISTS course_discussions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    is_essence BOOLEAN NOT NULL DEFAULT false,
    view_count INTEGER NOT NULL DEFAULT 0,
    reply_count INTEGER NOT NULL DEFAULT 0,
    like_count INTEGER NOT NULL DEFAULT 0,
    last_reply_at TIMESTAMPTZ,
    tags TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_discussions_course ON course_discussions(course_id);
CREATE INDEX IF NOT EXISTS idx_discussions_created_by ON course_discussions(created_by);
CREATE INDEX IF NOT EXISTS idx_discussions_pinned ON course_discussions(is_pinned) WHERE is_pinned = true;
CREATE INDEX IF NOT EXISTS idx_discussions_last_reply ON course_discussions(last_reply_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_discussions_tags ON course_discussions USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_discussions_title ON course_discussions USING GIN(title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_discussions_content ON course_discussions USING GIN(content gin_trgm_ops);

-- 讨论回复表
CREATE TABLE IF NOT EXISTS discussion_replies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    discussion_id UUID NOT NULL REFERENCES course_discussions(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES discussion_replies(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mentioned_user_ids UUID[],
    like_count INTEGER NOT NULL DEFAULT 0,
    is_instructor_reply BOOLEAN NOT NULL DEFAULT false,
    is_accepted BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_replies_discussion ON discussion_replies(discussion_id);
CREATE INDEX IF NOT EXISTS idx_replies_parent ON discussion_replies(parent_id);
CREATE INDEX IF NOT EXISTS idx_replies_created_by ON discussion_replies(created_by);
CREATE INDEX IF NOT EXISTS idx_replies_mentioned ON discussion_replies USING GIN(mentioned_user_ids);
CREATE INDEX IF NOT EXISTS idx_replies_instructor ON discussion_replies(is_instructor_reply) WHERE is_instructor_reply = true;

-- 讨论点赞记录表
CREATE TABLE IF NOT EXISTS discussion_likes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    discussion_id UUID REFERENCES course_discussions(id) ON DELETE CASCADE,
    reply_id UUID REFERENCES discussion_replies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (
        (discussion_id IS NOT NULL AND reply_id IS NULL) OR
        (discussion_id IS NULL AND reply_id IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_discussion_likes_unique ON discussion_likes(discussion_id, user_id) WHERE discussion_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_reply_likes_unique ON discussion_likes(reply_id, user_id) WHERE reply_id IS NOT NULL;

-- ==================== 直播课程与互动系统表 ====================

-- 直播配置表
CREATE TABLE IF NOT EXISTS live_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    section_id UUID REFERENCES course_sections(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    live_type VARCHAR(20) NOT NULL CHECK (live_type IN ('webrtc', 'tencent', 'dingtalk')),
    stream_key VARCHAR(100),
    push_url VARCHAR(500),
    play_url VARCHAR(500),
    hls_url VARCHAR(500),
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    actual_start_time TIMESTAMPTZ,
    actual_end_time TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'living', 'ended', 'cancelled')),
    max_viewers INTEGER NOT NULL DEFAULT 500,
    current_viewers INTEGER NOT NULL DEFAULT 0,
    total_viewers INTEGER NOT NULL DEFAULT 0,
    total_chat_messages INTEGER NOT NULL DEFAULT 0,
    total_likes INTEGER NOT NULL DEFAULT 0,
    is_recorded BOOLEAN NOT NULL DEFAULT true,
    record_url VARCHAR(500),
    playback_section_id UUID REFERENCES course_sections(id) ON DELETE SET NULL,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_live_course ON live_sessions(course_id);
CREATE INDEX IF NOT EXISTS idx_live_status ON live_sessions(status);
CREATE INDEX IF NOT EXISTS idx_live_start_time ON live_sessions(start_time);

-- 直播观看记录表
CREATE TABLE IF NOT EXISTS live_view_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    live_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    join_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    leave_time TIMESTAMPTZ,
    watch_duration_seconds INTEGER NOT NULL DEFAULT 0,
    is_online BOOLEAN NOT NULL DEFAULT true,
    device_type VARCHAR(50),
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_live_view_live ON live_view_records(live_id);
CREATE INDEX IF NOT EXISTS idx_live_view_user ON live_view_records(user_id);
CREATE INDEX IF NOT EXISTS idx_live_view_online ON live_view_records(is_online) WHERE is_online = true;

-- 直播聊天消息表
CREATE TABLE IF NOT EXISTS live_chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    live_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    message_type VARCHAR(20) NOT NULL DEFAULT 'normal' CHECK (message_type IN ('normal', 'system', 'gift', 'qa')),
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    deleted_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_live ON live_chat_messages(live_id);
CREATE INDEX IF NOT EXISTS idx_chat_created_at ON live_chat_messages(live_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_user ON live_chat_messages(user_id);

-- 直播连麦请求表
CREATE TABLE IF NOT EXISTS live_mic_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    live_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'ended')),
    approved_by UUID REFERENCES users(id),
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    duration_seconds INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mic_live ON live_mic_requests(live_id);
CREATE INDEX IF NOT EXISTS idx_mic_status ON live_mic_requests(status);

-- ==================== 作业管理系统表 ====================

-- 作业表
CREATE TABLE IF NOT EXISTS assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('document', 'code', 'case')),
    deadline TIMESTAMPTZ,
    max_score INTEGER NOT NULL DEFAULT 100,
    pass_score INTEGER NOT NULL DEFAULT 60,
    weight_percentage INTEGER NOT NULL DEFAULT 30,
    allow_late_submission BOOLEAN NOT NULL DEFAULT true,
    late_penalty_percentage INTEGER NOT NULL DEFAULT 10,
    enable_plagiarism_check BOOLEAN NOT NULL DEFAULT true,
    plagiarism_threshold INTEGER NOT NULL DEFAULT 80,
    attachment_urls TEXT[],
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_deadline ON assignments(deadline);
CREATE INDEX IF NOT EXISTS idx_assignments_type ON assignments(type);

-- 作业提交表
CREATE TABLE IF NOT EXISTS assignment_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT,
    attachment_urls TEXT[],
    submission_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_late BOOLEAN NOT NULL DEFAULT false,
    score INTEGER,
    feedback TEXT,
    graded_by UUID REFERENCES users(id),
    graded_at TIMESTAMPTZ,
    plagiarism_similarity_score INTEGER,
    plagiarism_detected BOOLEAN NOT NULL DEFAULT false,
    plagiarism_details JSONB,
    simhash_fingerprint VARCHAR(64),
    resubmit_count INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'returned', 'resubmitted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_user ON assignment_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON assignment_submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_plagiarism ON assignment_submissions(plagiarism_detected) WHERE plagiarism_detected = true;
CREATE INDEX IF NOT EXISTS idx_submissions_simhash ON assignment_submissions(simhash_fingerprint);

-- 作业批改标注表
CREATE TABLE IF NOT EXISTS assignment_annotations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    submission_id UUID NOT NULL REFERENCES assignment_submissions(id) ON DELETE CASCADE,
    annotated_by UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    start_position INTEGER,
    end_position INTEGER,
    annotation_type VARCHAR(20) NOT NULL CHECK (annotation_type IN ('comment', 'suggestion', 'error', 'praise')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_annotations_submission ON assignment_annotations(submission_id);

-- ==================== 360度培训评估系统表 ====================

-- 评估模板表
CREATE TABLE IF NOT EXISTS evaluation_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    dimensions JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

-- 培训评估表
CREATE TABLE IF NOT EXISTS training_evaluations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    training_plan_id UUID REFERENCES training_plans(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    evaluator_id UUID REFERENCES users(id),
    evaluation_type VARCHAR(20) NOT NULL CHECK (evaluation_type IN ('pre_self', 'post_self', 'manager', 'peer')),
    template_id UUID REFERENCES evaluation_templates(id) ON DELETE SET NULL,
    dimension_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
    overall_score INTEGER,
    comments TEXT,
    evaluation_time TIMESTAMPTZ,
    is_completed BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_evaluations_training ON training_evaluations(training_plan_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_user ON training_evaluations(user_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_type ON training_evaluations(evaluation_type);
CREATE INDEX IF NOT EXISTS idx_evaluations_completed ON training_evaluations(is_completed);
CREATE UNIQUE INDEX IF NOT EXISTS idx_evaluations_unique ON training_evaluations(training_plan_id, user_id, evaluation_type) WHERE training_plan_id IS NOT NULL;

-- ==================== 技能图谱与学习路径系统表 ====================

-- 岗位技能矩阵表
CREATE TABLE IF NOT EXISTS skill_matrix (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    position_name VARCHAR(200) NOT NULL,
    position_level VARCHAR(50) NOT NULL CHECK (position_level IN ('junior', 'intermediate', 'senior', 'expert')),
    department_id UUID REFERENCES departments(id),
    skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_skill_position ON skill_matrix(position_name, position_level);
CREATE INDEX IF NOT EXISTS idx_skill_department ON skill_matrix(department_id);
CREATE INDEX IF NOT EXISTS idx_skill_active ON skill_matrix(is_active) WHERE is_active = true;

-- 员工技能评估表
CREATE TABLE IF NOT EXISTS skill_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    skill_name VARCHAR(200) NOT NULL,
    current_score INTEGER NOT NULL CHECK (current_score >= 0 AND current_score <= 5),
    target_score INTEGER CHECK (target_score >= 0 AND target_score <= 5),
    assessment_source VARCHAR(20) NOT NULL CHECK (assessment_source IN ('self', 'manager', 'system', 'exam')),
    assessed_by UUID REFERENCES users(id),
    last_updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_assessments_user ON skill_assessments(user_id);
CREATE INDEX IF NOT EXISTS idx_assessments_skill ON skill_assessments(skill_name);
CREATE UNIQUE INDEX IF NOT EXISTS idx_assessments_unique ON skill_assessments(user_id, skill_name);

-- 学习路径表
CREATE TABLE IF NOT EXISTS learning_paths (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    target_position_id UUID REFERENCES skill_matrix(id),
    course_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    estimated_duration_hours INTEGER,
    is_auto_generated BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_paths_target ON learning_paths(target_position_id);
CREATE INDEX IF NOT EXISTS idx_paths_active ON learning_paths(is_active) WHERE is_active = true;

-- 用户学习路径关联表
CREATE TABLE IF NOT EXISTS user_learning_paths (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    path_id UUID NOT NULL REFERENCES learning_paths(id) ON DELETE CASCADE,
    progress_percentage INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('not_started', 'in_progress', 'completed')),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_paths_user ON user_learning_paths(user_id);
CREATE INDEX IF NOT EXISTS idx_user_paths_path ON user_learning_paths(path_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_paths_unique ON user_learning_paths(user_id, path_id);

-- ==================== 知识搜索系统表 ====================

-- 知识文章表（统一搜索索引）
CREATE TABLE IF NOT EXISTS knowledge_articles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    article_type VARCHAR(50) NOT NULL CHECK (article_type IN ('course', 'section', 'discussion', 'qa', 'document')),
    source_id UUID NOT NULL,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    tags TEXT[],
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_knowledge_title ON knowledge_articles USING GIN(title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_knowledge_content ON knowledge_articles USING GIN(content gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_knowledge_type ON knowledge_articles(article_type);
CREATE INDEX IF NOT EXISTS idx_knowledge_tags ON knowledge_articles USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_knowledge_course ON knowledge_articles(course_id);

-- ==================== 通知系统表 ====================

-- 通知表
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL CHECK (type IN ('system', 'training', 'exam', 'certificate', 'deadline')),
    title VARCHAR(200) NOT NULL,
    content TEXT,
    related_id UUID,
    related_type VARCHAR(50),
    is_read BOOLEAN NOT NULL DEFAULT false,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

-- ==================== 自动更新时间戳的触发器 ====================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_departments_updated_at
    BEFORE UPDATE ON departments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_courses_updated_at
    BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_course_sections_updated_at
    BEFORE UPDATE ON course_sections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_training_plans_updated_at
    BEFORE UPDATE ON training_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_enrollments_updated_at
    BEFORE UPDATE ON enrollments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_learning_progress_updated_at
    BEFORE UPDATE ON learning_progress
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_exams_updated_at
    BEFORE UPDATE ON exams
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_certificate_templates_updated_at
    BEFORE UPDATE ON certificate_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_course_discussions_updated_at
    BEFORE UPDATE ON course_discussions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_discussion_replies_updated_at
    BEFORE UPDATE ON discussion_replies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_live_sessions_updated_at
    BEFORE UPDATE ON live_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_assignments_updated_at
    BEFORE UPDATE ON assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_assignment_submissions_updated_at
    BEFORE UPDATE ON assignment_submissions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_evaluation_templates_updated_at
    BEFORE UPDATE ON evaluation_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_training_evaluations_updated_at
    BEFORE UPDATE ON training_evaluations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_skill_matrix_updated_at
    BEFORE UPDATE ON skill_matrix
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_skill_assessments_updated_at
    BEFORE UPDATE ON skill_assessments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_learning_paths_updated_at
    BEFORE UPDATE ON learning_paths
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_user_learning_paths_updated_at
    BEFORE UPDATE ON user_learning_paths
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_knowledge_articles_updated_at
    BEFORE UPDATE ON knowledge_articles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ==================== 示例数据 ====================

-- 创建示例用户 (密码: Admin@123)
INSERT INTO users (id, username, email, password_hash, name, role, position)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'admin',
    'admin@example.com',
    '$2a$10$rXlHqLJ3f5hGq3kF8sT0qO.p8h5G7f9j3h2G1f0a9s8d7f6g5h4j3',
    '系统管理员',
    'admin',
    '培训主管'
) ON CONFLICT (id) DO NOTHING;

-- 创建示例部门
INSERT INTO departments (id, name, description)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    '技术部',
    '技术研发部门'
) ON CONFLICT (id) DO NOTHING;

-- 创建示例课程分类
INSERT INTO course_categories (id, name, description, sort_order)
VALUES 
    ('00000000-0000-0000-0000-000000000001', '技术开发', '技术开发相关课程', 1),
    ('00000000-0000-0000-0000-000000000002', '管理培训', '管理能力培训课程', 2),
    ('00000000-0000-0000-0000-000000000003', '职业素养', '职业素养提升课程', 3)
ON CONFLICT (id) DO NOTHING;

-- 创建示例题库
INSERT INTO question_banks (id, name, description, created_by)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    '通用技术题库',
    '通用技术类考试题库',
    '00000000-0000-0000-0000-000000000001'
) ON CONFLICT (id) DO NOTHING;
