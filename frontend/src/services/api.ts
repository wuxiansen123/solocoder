import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data: { username: string; password: string }) => api.post('/auth/login', data),
  register: (data: any) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

export const formAPI = {
  list: (params?: any) => api.get('/forms', { params }),
  get: (id: string) => api.get(`/forms/${id}`),
  create: (data: any) => api.post('/forms', data),
  update: (id: string, data: any) => api.put(`/forms/${id}`, data),
  publish: (id: string, data: any) => api.post(`/forms/${id}/publish`, data),
  delete: (id: string) => api.delete(`/forms/${id}`),
  getVersions: (formId: string) => api.get(`/forms/${formId}/versions`),
  getVersion: (formId: string, versionId: string) => api.get(`/forms/${formId}/versions/${versionId}`),
  rollbackVersion: (formId: string, versionId: string) => api.post(`/forms/${formId}/versions/${versionId}/rollback`),
  compareVersions: (formId: string, v1: string, v2: string) => api.get(`/forms/${formId}/versions/${v1}/diff/${v2}`),
};

export const submissionAPI = {
  getSchema: (formId: string) => api.get(`/forms/${formId}/submissions/schema`),
  submit: (formId: string, data: any) => api.post(`/forms/${formId}/submissions/submit`, data),
  search: (formId: string, data: any) => api.post(`/forms/${formId}/submissions/search`, data),
  get: (formId: string, id: string) => api.get(`/forms/${formId}/submissions/${id}`),
  update: (formId: string, id: string, data: any) => api.put(`/forms/${formId}/submissions/${id}`, data),
  delete: (formId: string, id: string) => api.delete(`/forms/${formId}/submissions/${id}`),
  batchUpdate: (formId: string, data: any) => api.post(`/forms/${formId}/batch/update`, data),
  batchDelete: (formId: string, data: any) => api.post(`/forms/${formId}/batch/delete`, data),
  dedup: (formId: string, data: any) => api.post(`/forms/${formId}/batch/dedup`, data),
  getCleanRules: (formId: string) => api.get(`/forms/${formId}/batch/clean-rules`),
  setCleanRules: (formId: string, data: any) => api.post(`/forms/${formId}/batch/clean-rules`, data),
  clean: (formId: string, data: any) => api.post(`/forms/${formId}/batch/clean`, data),
};

export const categoryAPI = {
  list: () => api.get('/categories'),
  create: (data: any) => api.post('/categories', data),
  update: (id: string, data: any) => api.put(`/categories/${id}`, data),
  delete: (id: string) => api.delete(`/categories/${id}`),
};

export const exportAPI = {
  create: (formId: string, data: any) => api.post(`/forms/${formId}/exports`, data),
  get: (formId: string, jobId: string) => api.get(`/forms/${formId}/exports/${jobId}`),
  list: (formId: string, params?: any) => api.get(`/forms/${formId}/exports`, { params }),
};

export const fileAPI = {
  upload: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const approvalAPI = {
  getFlow: (formId: string) => api.get(`/forms/${formId}/approvals/flow`),
  createFlow: (formId: string, data: any) => api.post(`/forms/${formId}/approvals/flow`, data),
  updateFlow: (formId: string, flowId: string, data: any) => api.put(`/forms/${formId}/approvals/flow/${flowId}`, data),
  startApproval: (formId: string, submissionId: string) => api.post(`/forms/${formId}/approvals/start/${submissionId}`),
  approve: (formId: string, instanceId: string, comment?: string) => api.post(`/forms/${formId}/approvals/${instanceId}/approve`, { comment }),
  reject: (formId: string, instanceId: string, comment?: string) => api.post(`/forms/${formId}/approvals/${instanceId}/reject`, { comment }),
  transfer: (formId: string, instanceId: string, targetUserId: string, comment?: string) => api.post(`/forms/${formId}/approvals/${instanceId}/transfer`, { targetUserId, comment }),
  getInstances: (formId: string, params?: any) => api.get(`/forms/${formId}/approvals/instances`, { params }),
  getHistory: (formId: string, instanceId: string) => api.get(`/forms/${formId}/approvals/${instanceId}/history`),
  getPending: () => api.get('/forms/approvals/pending'),
};

export const webhookAPI = {
  list: (formId: string) => api.get(`/forms/${formId}/webhooks`),
  get: (formId: string, id: string) => api.get(`/forms/${formId}/webhooks/${id}`),
  create: (formId: string, data: any) => api.post(`/forms/${formId}/webhooks`, data),
  update: (formId: string, id: string, data: any) => api.put(`/forms/${formId}/webhooks/${id}`, data),
  delete: (formId: string, id: string) => api.delete(`/forms/${formId}/webhooks/${id}`),
  getLogs: (formId: string, id: string) => api.get(`/forms/${formId}/webhooks/${id}/logs`),
};

export const templateAPI = {
  list: (params?: any) => api.get('/templates', { params }),
  get: (id: string) => api.get(`/templates/${id}`),
  create: (data: any) => api.post('/templates', data),
  update: (id: string, data: any) => api.put(`/templates/${id}`, data),
  delete: (id: string) => api.delete(`/templates/${id}`),
  apply: (id: string, data?: any) => api.post(`/templates/${id}/apply`, data),
};

export default api;
