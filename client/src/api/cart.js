import { api } from './client.js';

export const cartApi = {
  list: (signal) => api('/cart', { signal }),
  add: (bookId) => api(`/cart/${bookId}`, { method: 'PUT' }),
  remove: (bookId) => api(`/cart/${bookId}`, { method: 'DELETE' }),
  /** Sends one buy request per book in the cart. Returns { placed, skipped, cart }. */
  checkout: ({ message }) => api('/cart/checkout', { method: 'POST', body: { message } }),
};
