import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { 
  ApiResponse, LoginRequest, LoginResponse, User, Course, TrainingPlan, Exam, Certificate, 
  Enrollment, LearningRecord, ExamAttempt, PaginatedResponse, CourseDiscussion, DiscussionReply,
  LiveSession, Assignment, AssignmentSubmission, TrainingEvaluation, SkillMatrix, LearningPath,
  UserLearningPath, SkillAssessment
} from '../types';

const API_BASE_URL = '/api';

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (data: LoginRequest) =>
    api.post<ApiResponse<LoginResponse>>('/auth/login', data),

  register: (data: { username: string; email: string; password: string; name: string }) =>
    api.post<ApiResponse<User>>('/auth/register', data),

  getProfile: () =>
    api.get<ApiResponse<User>>('/auth/profile'),

  updateProfile: (data: Partial<User>) =>
    api.put<ApiResponse<User>>('/auth/profile', data),
};

export const courseApi = {
  getAll: (params?: { category_id?: string; type?: string; status?: string; keyword?: string; page?: number; pageSize?: number }) =>
    api.get<ApiResponse<PaginatedResponse<Course>>>('/courses', { params }),

  get: (id: string) =>
    api.get<ApiResponse<Course>>(`/courses/${id}`),

  create: (data: Partial<Course>) =>
    api.post<ApiResponse<Course>>('/courses', data),

  update: (id: string, data: Partial<Course>) =>
    api.put<ApiResponse<Course>>(`/courses/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<void>>(`/courses/${id}`),

  getSections: (courseId: string) =>
    api.get<ApiResponse<any[]>>(`/courses/${courseId}/sections`),

  createSection: (courseId: string, data: any) =>
    api.post<ApiResponse<any>>(`/courses/${courseId}/sections`, data),

  updateSection: (sectionId: string, data: any) =>
    api.put<ApiResponse<any>>(`/courses/sections/${sectionId}`, data),

  deleteSection: (sectionId: string) =>
    api.delete<ApiResponse<void>>(`/courses/sections/${sectionId}`),
};

export const trainingPlanApi = {
  getAll: (params?: { status?: string; page?: number; pageSize?: number }) =>
    api.get<ApiResponse<PaginatedResponse<TrainingPlan>>>('/training-plans', { params }),

  get: (id: string) =>
    api.get<ApiResponse<TrainingPlan>>(`/training-plans/${id}`),

  create: (data: Partial<TrainingPlan>) =>
    api.post<ApiResponse<TrainingPlan>>('/training-plans', data),

  update: (id: string, data: Partial<TrainingPlan>) =>
    api.put<ApiResponse<TrainingPlan>>(`/training-plans/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<void>>(`/training-plans/${id}`),

  enroll: (planId: string, user_ids?: string[]) =>
    api.post<ApiResponse<Enrollment[]>>(`/training-plans/${planId}/enroll`, { user_ids }),
};

export const learningApi = {
  getMyEnrollments: (params?: { status?: string; page?: number; pageSize?: number }) =>
    api.get<ApiResponse<PaginatedResponse<Enrollment>>>('/learning/my-enrollments', { params }),

  recordProgress: (data: Partial<LearningRecord>) =>
    api.post<ApiResponse<LearningRecord>>('/learning/record-progress', data),

  getCourseProgress: (courseId: string) =>
    api.get<ApiResponse<any>>(`/learning/course-progress/${courseId}`),

  getPlanProgress: (planId: string) =>
    api.get<ApiResponse<any>>(`/learning/plan-progress/${planId}`),

  getMyRecords: (params?: { page?: number; pageSize?: number }) =>
    api.get<ApiResponse<PaginatedResponse<LearningRecord>>>('/learning/my-learning-records', { params }),
};

export const examApi = {
  getAll: (params?: { status?: string; page?: number; pageSize?: number }) =>
    api.get<ApiResponse<PaginatedResponse<Exam>>>('/exams', { params }),

  get: (id: string) =>
    api.get<ApiResponse<Exam>>(`/exams/${id}`),

  create: (data: Partial<Exam>) =>
    api.post<ApiResponse<Exam>>('/exams', data),

  update: (id: string, data: Partial<Exam>) =>
    api.put<ApiResponse<Exam>>(`/exams/${id}`, data),

  start: (id: string) =>
    api.post<ApiResponse<any>>(`/exams/${id}/start`),

  submit: (attemptId: string, data: { answers: any; screen_switch_count: number }) =>
    api.post<ApiResponse<any>>(`/exams/attempts/${attemptId}/submit`, data),

  getMyAttempts: (params?: { exam_id?: string; page?: number; pageSize?: number }) =>
    api.get<ApiResponse<PaginatedResponse<ExamAttempt>>>('/exams/attempts/my-attempts', { params }),

  getAttempt: (id: string) =>
    api.get<ApiResponse<ExamAttempt>>(`/exams/attempts/${id}`),
};

export const certificateApi = {
  verify: (code: string) =>
    api.get<ApiResponse<any>>('/certificates/verify', { params: { code } }),

  getMyCertificates: () =>
    api.get<ApiResponse<Certificate[]>>('/certificates/my-certificates'),

  get: (id: string) =>
    api.get<ApiResponse<Certificate>>(`/certificates/${id}`),

  generate: (data: any) =>
    api.post<ApiResponse<Certificate>>('/certificates/generate', data),
};

export const dashboardApi = {
  getOverview: () =>
    api.get<ApiResponse<any>>('/dashboard/overview'),

  getCompletionStats: (days?: number) =>
    api.get<ApiResponse<any[]>>('/dashboard/completion-stats', { params: { days } }),

  getCourseCompletionRank: (limit?: number) =>
    api.get<ApiResponse<any[]>>('/dashboard/course-completion-rank', { params: { limit } }),

  getExamPassRate: (days?: number) =>
    api.get<ApiResponse<any>>('/dashboard/exam-pass-rate', { params: { days } }),

  getDepartmentCoverage: () =>
    api.get<ApiResponse<any[]>>('/dashboard/department-training-coverage'),

  getMyStats: () =>
    api.get<ApiResponse<any>>('/dashboard/my-stats'),
};

// 课程讨论API
export const discussionApi = {
  create: (data: { course_id: string; title: string; content: string; tags?: string[] }) =>
    api.post<ApiResponse<CourseDiscussion>>('/discussions', data),

  getByCourse: (courseId: string, params?: { page?: number; pageSize?: number }) =>
    api.get<ApiResponse<{ discussions: CourseDiscussion[]; total: number }>>(`/discussions/course/${courseId}`, { params }),

  get: (id: string) =>
    api.get<ApiResponse<CourseDiscussion>>(`/discussions/${id}`),

  getReplies: (id: string) =>
    api.get<ApiResponse<DiscussionReply[]>>(`/discussions/${id}/replies`),

  reply: (id: string, data: { content: string; parent_id?: string }) =>
    api.post<ApiResponse<DiscussionReply>>(`/discussions/${id}/replies`, data),

  like: (id: string) =>
    api.post<ApiResponse<void>>(`/discussions/${id}/like`),

  setFlag: (id: string, data: { flag: 'pinned' | 'essence'; value: boolean }) =>
    api.put<ApiResponse<void>>(`/discussions/${id}/flag`, data),

  update: (id: string, data: { title?: string; content?: string; tags?: string[] }) =>
    api.put<ApiResponse<CourseDiscussion>>(`/discussions/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<void>>(`/discussions/${id}`),

  search: (keyword: string, params?: { course_id?: string; page?: number; pageSize?: number }) =>
    api.get<ApiResponse<any>>('/discussions/search/all', { params: { keyword, ...params } }),

  getHot: (limit?: number) =>
    api.get<ApiResponse<CourseDiscussion[]>>('/discussions/hot/list', { params: { limit } }),
};

// 直播API
export const liveApi = {
  create: (data: { course_id: string; title: string; description?: string; start_time: string; end_time?: string; platform: 'tencent' | 'dingtalk' | 'webrtc' }) =>
    api.post<ApiResponse<LiveSession>>('/live', data),

  getByCourse: (courseId: string) =>
    api.get<ApiResponse<LiveSession[]>>(`/live/course/${courseId}`),

  getUpcoming: (hours?: number) =>
    api.get<ApiResponse<LiveSession[]>>('/live/upcoming/list', { params: { hours } }),

  get: (id: string) =>
    api.get<ApiResponse<LiveSession>>(`/live/${id}`),

  start: (id: string) =>
    api.post<ApiResponse<LiveSession>>(`/live/${id}/start`),

  end: (id: string) =>
    api.post<ApiResponse<LiveSession>>(`/live/${id}/end`),

  updatePlayback: (id: string, playback_url: string) =>
    api.put<ApiResponse<LiveSession>>(`/live/${id}/playback`, { playback_url }),

  getWebRTCConfig: (id: string) =>
    api.get<ApiResponse<any>>(`/live/${id}/webrtc-config`),

  delete: (id: string) =>
    api.delete<ApiResponse<void>>(`/live/${id}`),

  getUserSessions: (userId: string) =>
    api.get<ApiResponse<LiveSession[]>>(`/live/user/${userId}/sessions`),
};

// 作业API
export const assignmentApi = {
  create: (data: Partial<Assignment>) =>
    api.post<ApiResponse<Assignment>>('/assignments', data),

  getByCourse: (courseId: string) =>
    api.get<ApiResponse<Assignment[]>>(`/assignments/course/${courseId}`),

  submit: (data: { assignment_id: string; content?: string; attachment_urls?: string[] }) =>
    api.post<ApiResponse<AssignmentSubmission>>('/assignments/submit', data),

  grade: (submissionId: string, data: { score: number; feedback?: string }) =>
    api.post<ApiResponse<AssignmentSubmission>>(`/assignments/grade/${submissionId}`, data),

  getSubmissions: (assignmentId: string) =>
    api.get<ApiResponse<AssignmentSubmission[]>>(`/assignments/${assignmentId}/submissions`),

  getMySubmissions: (params?: { courseId?: string }) =>
    api.get<ApiResponse<AssignmentSubmission[]>>('/assignments/user/submissions', { params }),

  getSubmission: (submissionId: string) =>
    api.get<ApiResponse<AssignmentSubmission>>(`/assignments/submission/${submissionId}`),

  getGrade: (courseId: string) =>
    api.get<ApiResponse<any>>(`/assignments/grade/course/${courseId}`),
};

// 培训评估API
export const evaluationApi = {
  create: (data: Partial<TrainingEvaluation>) =>
    api.post<ApiResponse<TrainingEvaluation>>('/evaluations', data),

  getByUser: (userId: string, params?: { type?: string }) =>
    api.get<ApiResponse<TrainingEvaluation[]>>(`/evaluations/user/${userId}`, { params }),

  getPrePostComparison: (userId: string, params?: { courseId?: string }) =>
    api.get<ApiResponse<any>>(`/evaluations/comparison/${userId}`, { params }),

  getAggregated: (params?: { dimension?: string; departmentId?: string }) =>
    api.get<ApiResponse<any>>('/evaluations/analysis/aggregated', { params }),

  getCourseReport: (courseId: string) =>
    api.get<ApiResponse<any>>(`/evaluations/report/course/${courseId}`),

  get: (id: string) =>
    api.get<ApiResponse<TrainingEvaluation>>(`/evaluations/${id}`),

  update: (id: string, data: Partial<TrainingEvaluation>) =>
    api.put<ApiResponse<TrainingEvaluation>>(`/evaluations/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<void>>(`/evaluations/${id}`),
};

// 技能图谱API
export const skillApi = {
  createMatrix: (data: Partial<SkillMatrix>) =>
    api.post<ApiResponse<SkillMatrix>>('/skills/matrix', data),

  getAllMatrices: () =>
    api.get<ApiResponse<SkillMatrix[]>>('/skills/matrix'),

  getMatrix: (id: string) =>
    api.get<ApiResponse<SkillMatrix>>(`/skills/matrix/${id}`),

  updateMatrix: (id: string, data: Partial<SkillMatrix>) =>
    api.put<ApiResponse<SkillMatrix>>(`/skills/matrix/${id}`, data),

  deleteMatrix: (id: string) =>
    api.delete<ApiResponse<void>>(`/skills/matrix/${id}`),

  createAssessment: (data: Partial<SkillAssessment>) =>
    api.post<ApiResponse<SkillAssessment>>('/skills/assessment', data),

  getUserAssessments: (userId: string, params?: { matrixId?: string }) =>
    api.get<ApiResponse<SkillAssessment[]>>(`/skills/assessment/user/${userId}`, { params }),

  getGapAnalysis: (userId: string, matrixId: string) =>
    api.get<ApiResponse<any>>(`/skills/gap/${userId}/${matrixId}`),

  getRecommendations: (userId: string, matrixId: string) =>
    api.get<ApiResponse<any>>(`/skills/recommend/${userId}/${matrixId}`),

  createLearningPath: (data: Partial<LearningPath>) =>
    api.post<ApiResponse<LearningPath>>('/skills/learning-path', data),

  getAllLearningPaths: () =>
    api.get<ApiResponse<LearningPath[]>>('/skills/learning-path'),

  startLearningPath: (pathId: string) =>
    api.post<ApiResponse<UserLearningPath>>(`/skills/learning-path/start/${pathId}`),

  getUserLearningPaths: (userId: string) =>
    api.get<ApiResponse<UserLearningPath[]>>(`/skills/learning-path/user/${userId}`),

  updatePathProgress: (pathId: string, data: { courseId: string; completed: boolean }) =>
    api.put<ApiResponse<UserLearningPath>>(`/skills/learning-path/progress/${pathId}`, data),

  getGrowthCurve: (userId: string, params?: { skillName?: string }) =>
    api.get<ApiResponse<any>>(`/skills/growth/${userId}`, { params }),
};

export default api;
