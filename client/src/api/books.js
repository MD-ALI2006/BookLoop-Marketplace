import { api } from './client.js';

export const booksApi = {
  list: (query, signal) => api('/books', { query, signal }),
  mine: (signal) => api('/books/mine', { signal }),
  get: (id, signal) => api(`/books/${id}`, { signal }),
  similar: (id, signal) => api(`/books/${id}/similar`, { signal }),
  /** @param {FormData} formData fields + up to 4 `images` files */
  create: (formData) => api('/books', { method: 'POST', body: formData }),
  update: (id, changes) => api(`/books/${id}`, { method: 'PATCH', body: changes }),
  /** @param {FormData} formData `keep` (JSON array of publicIds) + new `images` files */
  replacePhotos: (id, formData) => api(`/books/${id}/photos`, { method: 'PUT', body: formData }),
  remove: (id) => api(`/books/${id}`, { method: 'DELETE' }),
};
