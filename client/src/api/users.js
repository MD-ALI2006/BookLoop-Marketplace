import { api } from './client.js';

export const usersApi = {
  seller: (id, signal) => api(`/users/${id}`, { signal }),
};

export const savedApi = {
  list: (signal) => api('/saved', { signal }),
  save: (bookId) => api(`/saved/${bookId}`, { method: 'PUT' }),
  unsave: (bookId) => api(`/saved/${bookId}`, { method: 'DELETE' }),
};
