import { api } from './client.js';

export const notificationsApi = {
  /** { items, unread } – the newest 30. */
  list: (signal) => api('/notifications', { signal }),
  markRead: (id) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => api('/notifications/read-all', { method: 'PATCH' }),
};
