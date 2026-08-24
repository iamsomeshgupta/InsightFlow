import axios from "axios";

export const API_BASE_URL = "http://localhost:8000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token expiry / unauthorized requests
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login" && window.location.pathname !== "/register" && window.location.pathname !== "/") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (email, password) => api.post("/auth/register", { email, password }),
  login: (email, password) => api.post("/auth/login", { email, password }),
  getMe: () => api.get("/auth/me"),
};

export const datasetsAPI = {
  upload: (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/datasets/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      onUploadProgress,
    });
  },
  getAll: () => api.get("/datasets"),
  getOne: (id) => api.get(`/datasets/${id}`),
  delete: (id) => api.delete(`/datasets/${id}`),
  rename: (id, filename) => api.patch(`/datasets/${id}`, { filename }),
  getProfile: (id) => api.get(`/datasets/${id}/profile`),
  getPreview: (id, params) => api.get(`/datasets/${id}/preview`, { params }),
};

export const chatAPI = {
  getConversations: (datasetId) => api.get(`/conversations?dataset_id=${datasetId}`),
  getConversation: (id) => api.get(`/conversations/${id}`),
  createConversation: (datasetId, title) => api.post("/conversations", { dataset_id: datasetId, title }),
  renameConversation: (id, title) => api.patch(`/conversations/${id}`, { title }),
  deleteConversation: (id) => api.delete(`/conversations/${id}`),
  sendMessage: (conversationId, content) => api.post("/chat", { conversation_id: conversationId, content }),
};

export const reportsAPI = {
  generate: (datasetId, title, selectedInsights) => 
    api.post("/reports/generate", { dataset_id: datasetId, title, selected_insights: selectedInsights }),
  getAll: (datasetId) => api.get(`/reports?dataset_id=${datasetId}`),
  getOne: (id) => api.get(`/reports/${id}`),
};

export default api;
