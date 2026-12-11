import { api } from './client.js';

export const requestsApi = {
  create: ({ bookId, message, offerPrice }) =>
    api('/requests', { method: 'POST', body: { bookId, message, offerPrice } }),
  summary: (signal) => api('/requests/summary', { signal }),
  incoming: (signal) => api('/requests/incoming', { signal }),
  outgoing: (signal) => api('/requests/outgoing', { signal }),
  purchases: (signal) => api('/requests/purchases', { signal }),
  respond: (id, status) => api(`/requests/${id}`, { method: 'PATCH', body: { status } }),
};

/** Fired after any request changes so the header badge refreshes without a page change. */
export const REQUESTS_CHANGED = 'bookloop:requests-changed';
export function notifyRequestsChanged() {
  window.dispatchEvent(new Event(REQUESTS_CHANGED));
}
