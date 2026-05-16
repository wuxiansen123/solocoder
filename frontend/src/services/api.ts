import axios from 'axios';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000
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
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data: any) => api.post('/auth/register', data),
  login: (data: any) => api.post('/auth/login', data),
  getCurrentUser: () => api.get('/auth/me'),
  updateProfile: (data: any) => api.put('/auth/profile', data)
};

export const userAPI = {
  search: (params: any) => api.get('/users/search', { params }),
  getUser: (id: string) => api.get(`/users/${id}`),
  getContacts: () => api.get('/users/contacts'),
  addContact: (data: any) => api.post('/users/contacts', data),
  updateContact: (id: string, data: any) => api.put(`/users/contacts/${id}`, data),
  deleteContact: (id: string) => api.delete(`/users/contacts/${id}`)
};

export const departmentAPI = {
  getDepartments: () => api.get('/departments'),
  createDepartment: (data: any) => api.post('/departments', data),
  updateDepartment: (id: string, data: any) => api.put(`/departments/${id}`, data),
  deleteDepartment: (id: string) => api.delete(`/departments/${id}`),
  getDepartmentUsers: (id: string) => api.get(`/departments/${id}/users`)
};

export const conversationAPI = {
  getConversations: () => api.get('/conversations'),
  getOrCreatePrivate: (data: any) => api.post('/conversations/private', data),
  updateSettings: (id: string, data: any) => api.put(`/conversations/${id}/settings`, data),
  markAsRead: (id: string) => api.post(`/conversations/${id}/read`),
  deleteConversation: (id: string) => api.delete(`/conversations/${id}`)
};

export const groupAPI = {
  createGroup: (data: any) => api.post('/groups', data),
  getGroup: (id: string) => api.get(`/groups/${id}`),
  updateGroup: (id: string, data: any) => api.put(`/groups/${id}`, data),
  dissolveGroup: (id: string) => api.delete(`/groups/${id}`),
  addMembers: (id: string, member_ids: string[]) => api.post(`/groups/${id}/members`, { member_ids }),
  removeMember: (id: string, memberId: string) => api.delete(`/groups/${id}/members/${memberId}`),
  updateMemberRole: (id: string, memberId: string, role: string) => api.put(`/groups/${id}/members/${memberId}/role`, { role })
};

export const messageAPI = {
  getMessages: (params: any) => api.get('/messages', { params }),
  sendMessage: (data: any) => api.post('/messages', data),
  updateMessage: (id: string, data: any) => api.put(`/messages/${id}`, data),
  deleteMessage: (id: string) => api.delete(`/messages/${id}`),
  searchMessages: (params: any) => api.get('/messages/search', { params })
};

export const fileAPI = {
  uploadFile: (file: File, onProgress?: (progress: number) => void) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/files/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      }
    });
  },
  getFiles: () => api.get('/files'),
  deleteFile: (id: string) => api.delete(`/files/${id}`)
};

export default api;