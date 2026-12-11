import { api } from './client.js';

export const authApi = {
  me: () => api('/auth/me'),
  login: (credentials) => api('/auth/login', { method: 'POST', body: credentials }),
  register: (details) => api('/auth/register', { method: 'POST', body: details }),
  logout: () => api('/auth/logout', { method: 'POST' }),
  updateMe: (changes) => api('/auth/me', { method: 'PATCH', body: changes }),
};
