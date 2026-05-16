import axios from 'axios';
import { ApiResponse } from '../types';
import { useAuthStore } from '../store';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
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
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (username: string, password: string) =>
    api.post<ApiResponse>('/auth/login', { username, password }),
  register: (data: any) => api.post<ApiResponse>('/auth/register', data),
  getMe: () => api.get<ApiResponse>('/auth/me'),
};

export const appApi = {
  getApps: (params?: any) => api.get<ApiResponse>('/apps', { params }),
  getApp: (id: string) => api.get<ApiResponse>(`/apps/${id}`),
  createApp: (data: any) => api.post<ApiResponse>('/apps', data),
  updateApp: (id: string, data: any) => api.put<ApiResponse>(`/apps/${id}`, data),
  deleteApp: (id: string) => api.delete<ApiResponse>(`/apps/${id}`),
};

export const environmentApi = {
  getEnvironments: (appId: string) => api.get<ApiResponse>(`/apps/${appId}/environments`),
  createEnvironment: (appId: string, data: any) => api.post<ApiResponse>(`/apps/${appId}/environments`, data),
  getEnvironment: (id: string) => api.get<ApiResponse>(`/environments/${id}`),
  updateEnvironment: (id: string, data: any) => api.put<ApiResponse>(`/environments/${id}`, data),
  deleteEnvironment: (id: string) => api.delete<ApiResponse>(`/environments/${id}`),
};

export const configApi = {
  getConfigs: (appId: string, envId: string, params?: any) =>
    api.get<ApiResponse>(`/apps/${appId}/envs/${envId}/configs`, { params }),
  createConfig: (appId: string, envId: string, data: any) =>
    api.post<ApiResponse>(`/apps/${appId}/envs/${envId}/configs`, data),
  updateConfig: (id: string, data: any) => api.put<ApiResponse>(`/configs/${id}`, data),
  deleteConfig: (id: string) => api.delete<ApiResponse>(`/configs/${id}`),
  importConfig: (appId: string, data: any) =>
    api.post<ApiResponse>(`/apps/${appId}/configs/import`, data),
  exportConfig: (appId: string, envId: string, format?: string) =>
    api.get(`/apps/${appId}/envs/${envId}/configs/export`, {
      params: { format },
      responseType: 'blob',
    }),
  getSyncPreview: (appId: string, fromEnv: string, toEnv: string) =>
    api.get<ApiResponse>(`/apps/${appId}/configs/sync-preview`, {
      params: { fromEnv, toEnv },
    }),
  syncConfig: (appId: string, data: any) =>
    api.post<ApiResponse>(`/apps/${appId}/configs/sync`, data),
};

export const releaseApi = {
  getReleases: (appId: string, envId: string, params?: any) =>
    api.get<ApiResponse>(`/apps/${appId}/envs/${envId}/releases`, { params }),
  createRelease: (appId: string, envId: string, data: any) =>
    api.post<ApiResponse>(`/apps/${appId}/envs/${envId}/releases`, data),
  approveRelease: (id: string, comment?: string) =>
    api.post<ApiResponse>(`/releases/${id}/approve`, { comment }),
  rollbackRelease: (id: string) => api.post<ApiResponse>(`/releases/${id}/rollback`),
  getDiff: (appId: string, envId: string, v1: string, v2: string) =>
    api.get<ApiResponse>(`/apps/${appId}/envs/${envId}/releases/diff`, {
      params: { v1, v2 },
    }),
};

export const auditApi = {
  getLogs: (params?: any) => api.get<ApiResponse>('/audit-logs', { params }),
  getLog: (id: string) => api.get<ApiResponse>(`/audit-logs/${id}`),
};

export default api;
