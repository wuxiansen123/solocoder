import axios from 'axios';
import {
  DataSource,
  SyncTask,
  TaskExecution,
  AlertRule,
  AlertEvent,
  DeadLetterQueue,
  DashboardSummary,
  TaskMetrics,
  ConsistencyReport,
  SlaPolicy,
  SlaViolation,
  SlaDailyStat,
  TargetHealth,
  ConsistencyCheckResult
} from '../types';

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
});

api.interceptors.response.use(
  (response) => {
    if (response.data.code === 0) {
      return response.data.data;
    }
    throw new Error(response.data.message || '请求失败');
  },
  (error) => {
    const message = error.response?.data?.message || error.message || '请求失败';
    return Promise.reject(new Error(message));
  }
);

export const dataSourceApi = {
  getAll: (params?: { type?: string; status?: string; page?: number; pageSize?: number }) =>
    api.get<any, { list: DataSource[]; total: number }>('/data-sources', { params }),
  get: (id: string) => api.get<any, DataSource>(`/data-sources/${id}`),
  create: (data: Partial<DataSource>) => api.post<any, DataSource>('/data-sources', data),
  update: (id: string, data: Partial<DataSource>) => api.put<any, DataSource>(`/data-sources/${id}`, data),
  delete: (id: string) => api.delete(`/data-sources/${id}`),
  test: (id: string) => api.post(`/data-sources/${id}/test`),
  triggerHealthCheck: () => api.post('/data-sources/health-check'),
};

export const syncTaskApi = {
  getAll: (params?: { status?: string; syncType?: string; page?: number; pageSize?: number }) =>
    api.get<any, { list: SyncTask[]; total: number }>('/sync-tasks', { params }),
  get: (id: string) => api.get<any, SyncTask>(`/sync-tasks/${id}`),
  create: (data: Partial<SyncTask>) => api.post<any, SyncTask>('/sync-tasks', data),
  update: (id: string, data: Partial<SyncTask>) => api.put<any, SyncTask>(`/sync-tasks/${id}`, data),
  delete: (id: string) => api.delete(`/sync-tasks/${id}`),
  start: (id: string) => api.post(`/sync-tasks/${id}/start`),
  pause: (id: string) => api.put(`/sync-tasks/${id}/pause`),
  resume: (id: string) => api.put(`/sync-tasks/${id}/resume`),
  stop: (id: string) => api.put(`/sync-tasks/${id}/stop`),
  getExecutions: (id: string, params?: { page?: number; pageSize?: number }) =>
    api.get<any, { list: TaskExecution[]; total: number }>(`/sync-tasks/${id}/executions`, { params }),
};

export const monitorApi = {
  getDashboard: () => api.get<any, { summary: DashboardSummary; taskMetrics: TaskMetrics[]; recentAlerts: AlertEvent[] }>('/monitor/dashboard'),
  getTaskMetrics: (id: string) => api.get<any, TaskMetrics>(`/monitor/tasks/${id}/metrics`),
  getAlertRules: (params?: { page?: number; pageSize?: number }) =>
    api.get<any, { list: AlertRule[]; total: number }>('/monitor/alert-rules', { params }),
  createAlertRule: (data: Partial<AlertRule>) => api.post<any, AlertRule>('/monitor/alert-rules', data),
  updateAlertRule: (id: string, data: Partial<AlertRule>) => api.put<any, AlertRule>(`/monitor/alert-rules/${id}`, data),
  deleteAlertRule: (id: string) => api.delete(`/monitor/alert-rules/${id}`),
  getAlertEvents: (params?: { status?: string; page?: number; pageSize?: number }) =>
    api.get<any, { list: AlertEvent[]; total: number }>('/monitor/alert-events', { params }),
  acknowledgeAlert: (id: string) => api.put(`/monitor/alert-events/${id}/acknowledge`),
  resolveAlert: (id: string) => api.put(`/monitor/alert-events/${id}/resolve`),
  getDeadLetterQueue: (params?: { taskId?: string; status?: string; page?: number; pageSize?: number }) =>
    api.get<any, { list: DeadLetterQueue[]; total: number }>('/monitor/dead-letter-queue', { params }),
  retryDeadLetter: (id: string) => api.post(`/monitor/dead-letter-queue/${id}/retry`),
};

export const dataQualityApi = {
  // 数据一致性检查
  checkConsistency: (taskId: string, options?: any) =>
    api.post<any, ConsistencyCheckResult>(`/data-quality/consistency/${taskId}`, options),
  getLatestConsistencyReport: (taskId: string) =>
    api.get<any, ConsistencyReport>(`/data-quality/consistency/${taskId}/latest`),
  getConsistencyReportHistory: (taskId: string, params?: { page?: number; pageSize?: number }) =>
    api.get<any, { list: ConsistencyReport[]; total: number }>(`/data-quality/consistency/${taskId}/history`, { params }),

  // SLA策略管理
  getSlaPolicies: (taskId: string) =>
    api.get<any, SlaPolicy[]>(`/data-quality/sla/policies/${taskId}`),
  createSlaPolicy: (data: Partial<SlaPolicy>) =>
    api.post<any, SlaPolicy>('/data-quality/sla/policies', data),
  updateSlaPolicy: (id: string, data: Partial<SlaPolicy>) =>
    api.put<any, SlaPolicy>(`/data-quality/sla/policies/${id}`, data),
  deleteSlaPolicy: (id: string) =>
    api.delete(`/data-quality/sla/policies/${id}`),
  evaluateSlaPolicies: () =>
    api.post('/data-quality/sla/evaluate'),
  getSlaViolations: (taskId: string, params?: { days?: number }) =>
    api.get<any, SlaViolation[]>(`/data-quality/sla/violations/${taskId}`, { params }),
  getSlaDailyStats: (taskId: string, params?: { days?: number }) =>
    api.get<any, SlaDailyStat[]>(`/data-quality/sla/stats/${taskId}`, { params }),

  // 目标健康检查
  checkTargetHealth: (taskId: string) =>
    api.get<any, TargetHealth>(`/data-quality/health/target/${taskId}`),
  getTargetHealthHistory: (taskId: string, params?: { hours?: number }) =>
    api.get<any, TargetHealth[]>(`/data-quality/health/target/${taskId}/history`, { params }),
};

export default api;
