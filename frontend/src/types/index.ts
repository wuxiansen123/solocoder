export interface User {
  id: string;
  username: string;
  email: string;
  name: string;
  avatar_url?: string;
  role: 'admin' | 'manager' | 'employee';
  department_id?: string;
  position?: string;
  is_active: boolean;
  created_at: string;
}

export interface Course {
  id: string;
  title: string;
  description?: string;
  category_id?: string;
  type: 'online' | 'offline';
  instructor_name?: string;
  cover_url?: string;
  duration_minutes: number;
  credits: number;
  applicable_positions?: string[];
  status: 'draft' | 'published' | 'archived';
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CourseSection {
  id: string;
  course_id: string;
  title: string;
  description?: string;
  type: 'video' | 'document' | 'quiz' | 'text';
  content_url?: string;
  content?: string;
  duration_seconds: number;
  sort_order: number;
  is_free: boolean;
  created_at: string;
  updated_at: string;
}

export interface TrainingPlan {
  id: string;
  name: string;
  description?: string;
  cover_url?: string;
  course_ids: string[];
  required_course_count: number;
  optional_course_count: number;
  deadline?: string;
  is_periodic: boolean;
  period_cycle?: 'monthly' | 'quarterly' | 'yearly';
  target_departments?: string[];
  target_positions?: string[];
  status: 'draft' | 'active' | 'ended';
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  user_id: string;
  training_plan_id?: string;
  course_id?: string;
  enrollment_type: 'self' | 'assigned' | 'batch';
  enrolled_by?: string;
  progress_percentage: number;
  status: 'enrolled' | 'in_progress' | 'completed' | 'expired' | 'failed';
  completed_at?: string;
  enrolled_at: string;
  updated_at: string;
}

export interface LearningRecord {
  id: string;
  user_id: string;
  course_id: string;
  section_id: string;
  watched_duration_seconds: number;
  total_duration_seconds: number;
  completion_percentage: number;
  is_completed: boolean;
  first_access_at: string;
  last_access_at: string;
  completed_at?: string;
}

export interface ExamQuestion {
  id: string;
  bank_id: string;
  type: 'single_choice' | 'multiple_choice' | 'judgment' | 'short_answer';
  difficulty: 'easy' | 'medium' | 'hard';
  content: any;
  score: number;
  explanation?: string;
  tags?: string[];
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Exam {
  id: string;
  title: string;
  description?: string;
  training_plan_id?: string;
  course_id?: string;
  question_selection_rules: any;
  fixed_questions?: string[];
  duration_minutes: number;
  passing_score: number;
  max_attempts: number;
  start_time?: string;
  end_time?: string;
  enable_anti_cheating: boolean;
  status: 'draft' | 'published' | 'ended';
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ExamAttempt {
  id: string;
  exam_id: string;
  user_id: string;
  attempt_number: number;
  questions: ExamQuestion[];
  answers?: any;
  score?: number;
  is_passed?: boolean;
  is_submitted: boolean;
  started_at: string;
  submitted_at?: string;
  graded_at?: string;
  graded_by?: string;
  time_spent_seconds?: number;
  screen_switch_count: number;
  is_cheating_suspected: boolean;
  cheating_reason?: string;
  created_at: string;
}

export interface Certificate {
  id: string;
  certificate_number: string;
  user_id: string;
  course_id?: string;
  training_plan_id?: string;
  certificate_type: 'completion' | 'achievement' | 'exam';
  title: string;
  issue_date: string;
  expiry_date?: string;
  file_url?: string;
  verification_code: string;
  is_verified: boolean;
  issued_by?: string;
  created_at: string;
}

export interface ApiResponse<T = any> {
  code: number;
  data: T;
  message: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface PaginatedResponse<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

// 课程讨论
export interface CourseDiscussion {
  id: string;
  course_id: string;
  title: string;
  content: string;
  created_by: string;
  creator?: User;
  is_pinned: boolean;
  is_essence: boolean;
  view_count: number;
  reply_count: number;
  like_count: number;
  last_reply_at: string;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export interface DiscussionReply {
  id: string;
  discussion_id: string;
  content: string;
  created_by: string;
  creator?: User;
  parent_id?: string;
  mentioned_users?: string[];
  created_at: string;
}

// 直播会话
export interface LiveSession {
  id: string;
  course_id: string;
  course?: Course;
  title: string;
  description?: string;
  start_time: string;
  end_time?: string;
  actual_start_time?: string;
  actual_end_time?: string;
  platform: 'tencent' | 'dingtalk' | 'webrtc';
  stream_key?: string;
  playback_url?: string;
  status: 'scheduled' | 'live' | 'ended';
  has_recording: boolean;
  duration?: number;
  viewer_count?: number;
  peak_viewer_count?: number;
  message_count?: number;
  hand_raise_count?: number;
  created_by: string;
  creator?: User;
  created_at: string;
  updated_at: string;
}

// 作业
export interface Assignment {
  id: string;
  course_id: string;
  title: string;
  description: string;
  type: 'document' | 'code' | 'case';
  deadline?: string;
  max_score: number;
  pass_score: number;
  weight_percentage: number;
  allow_late_submission: boolean;
  late_penalty_percentage: number;
  enable_plagiarism_check: boolean;
  attachment_urls?: string[];
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface AssignmentSubmission {
  id: string;
  assignment_id: string;
  assignment?: Assignment;
  user_id: string;
  user?: User;
  content?: string;
  attachment_urls?: string[];
  submission_time: string;
  is_late: boolean;
  resubmit_count: number;
  status: 'submitted' | 'graded';
  score?: number;
  feedback?: string;
  graded_by?: string;
  graded_at?: string;
  plagiarism_similarity_score?: number;
  plagiarism_detected?: boolean;
  plagiarism_details?: any;
}

// 培训评估
export interface TrainingEvaluation {
  id: string;
  training_plan_id?: string;
  course_id?: string;
  user_id: string;
  user?: User;
  evaluator_id?: string;
  evaluator?: User;
  evaluation_type: 'self' | 'pre' | 'post' | 'manager';
  dimension_scores: Array<{
    dimension: string;
    score: number;
    comment?: string;
  }>;
  overall_score: number;
  comments?: string;
  created_at: string;
}

// 技能矩阵
export interface SkillMatrix {
  id: string;
  job_title: string;
  department?: string;
  description?: string;
  skill_dimensions: Array<{
    name: string;
    required_score: number;
    weight: number;
    description?: string;
  }>;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// 技能评估
export interface SkillAssessment {
  id: string;
  user_id: string;
  skill_matrix_id?: string;
  skill_name: string;
  current_score: number;
  target_score?: number;
  assessment_type?: 'self' | 'manager' | 'peer';
  assessed_by?: string;
  evidence?: string;
  assessment_date: string;
}

// 学习路径
export interface LearningPath {
  id: string;
  name: string;
  description?: string;
  skill_matrix_id?: string;
  target_skill?: string;
  courses: Array<{
    course_id: string;
    order_index: number;
    is_required?: boolean;
  }>;
  created_by: string;
  created_at: string;
}

export interface UserLearningPath {
  id: string;
  user_id: string;
  learning_path_id: string;
  learning_path?: LearningPath;
  progress: number;
  status: 'not_started' | 'in_progress' | 'completed';
  start_date?: string;
  completion_date?: string;
}

// 直播聊天消息
export interface LiveChatMessage {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  timestamp: Date;
  type: 'chat' | 'system' | 'hand_raise' | 'join' | 'leave';
}
