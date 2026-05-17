import axios from 'axios';

const API_BASE_URL = '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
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
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (username: string, password: string) =>
    api.post('/auth/login', { username, password })
};

export const routesAPI = {
  getAll: () => api.get('/routes'),
  getById: (id: string) => api.get(`/routes/${id}`),
  create: (data: any) => api.post('/routes', data),
  update: (id: string, data: any) => api.put(`/routes/${id}`, data),
  delete: (id: string) => api.delete(`/routes/${id}`),
  enable: (id: string) => api.patch(`/routes/${id}`, { enabled: true }),
  disable: (id: string) => api.patch(`/routes/${id}`, { enabled: false })
};

export const appsAPI = {
  getAll: () => api.get('/apps'),
  getById: (id: string) => api.get(`/apps/${id}`),
  create: (data: any) => api.post('/apps', data),
  update: (id: string, data: any) => api.put(`/apps/${id}`, data),
  delete: (id: string) => api.delete(`/apps/${id}`),
  regenerateKey: (id: string) => api.post(`/apps/${id}/regenerate-key`)
};

export default api;
