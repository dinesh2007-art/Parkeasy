import axios from 'axios';

function resolveApiUrl() {
  const raw = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    raw.startsWith('http://') &&
    !raw.includes('localhost') &&
    !raw.includes('127.0.0.1')
  ) {
    return raw.replace(/^http:/, 'https:');
  }
  return raw;
}

const api = axios.create({
  baseURL: resolveApiUrl(),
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

export default api;
