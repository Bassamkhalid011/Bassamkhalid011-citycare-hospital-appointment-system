/**
 * Axios instance with JWT auth header and 401 auto-logout.
 * All API calls should import this instead of raw axios.
 */
import axios from 'axios';

// Empty by default: requests go to /api on the same origin and Vite proxies them to the backend.
const BASE_URL = import.meta.env.VITE_API_URL || '';

const client = axios.create({
  baseURL: `${BASE_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the stored JWT before every request
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// FastAPI validation errors arrive as a list of objects; turn them into one readable string
function flattenDetail(detail) {
  if (!Array.isArray(detail)) return detail;
  return detail
    .map((d) => {
      const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : '';
      const msg = String(d.msg ?? '').replace(/^Value error, /, '');
      return field && typeof field === 'string' ? `${field.replace(/_/g, ' ')}: ${msg}` : msg;
    })
    .join(' · ');
}

// On 401 from a protected call, clear storage and send user back to login.
// Auth calls (wrong password etc.) keep the error so the form can show it.
client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.data?.detail) {
      err.response.data.detail = flattenDetail(err.response.data.detail);
    }
    const isAuthCall = err.config?.url?.startsWith('/auth/');
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default client;
