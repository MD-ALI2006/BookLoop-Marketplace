/**
 * Thin fetch wrapper used by every API module.
 * - Sends the httpOnly session cookie (credentials: 'include').
 * - Serialises JSON bodies; leaves FormData alone so the browser sets the multipart boundary.
 * - Normalises every failure into an ApiError with a human-readable message and optional
 *   per-field errors from server-side validation.
 */
export const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status = 0, fields = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

export async function api(path, { method = 'GET', body, query, signal } = {}) {
  let url = `${API_BASE}/api${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params.set(key, value);
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(url, {
      method,
      signal,
      credentials: 'include',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach BookLoop. Check your connection and try again.');
  }

  if (res.status === 204) return null;

  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    const message =
      data?.error?.message ??
      (res.status >= 500 ? 'The server ran into a problem. Try again in a moment.' : `Request failed (${res.status})`);
    throw new ApiError(message, res.status, data?.error?.fields ?? null);
  }

  return data;
}

/** Turns a stored image URL into something the browser can load. */
export function imageUrl(url) {
  if (!url) return '';
  return url.startsWith('/') ? `${API_BASE}${url}` : url;
}
