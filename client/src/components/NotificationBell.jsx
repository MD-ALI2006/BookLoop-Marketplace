import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { notificationsApi } from '../api/notifications.js';
import { REQUESTS_CHANGED } from '../api/requests.js';
import { useDismiss } from '../hooks/useDismiss.js';
import { useToast } from '../hooks/useToast.js';
import { timeAgo } from '../utils/format.js';

const POLL_MS = 60_000;

/**
 * Loads the user's notifications on navigation, when a request changes, and every minute
 * while the tab is visible.
 */
function useNotifications(pathname) {
  const [data, setData] = useState({ items: [], unread: 0, loaded: false });

  const load = useCallback((signal) => {
    notificationsApi
      .list(signal)
      .then((res) => setData({ ...res, loaded: true }))
      .catch(() => {}); // a missed refresh isn't worth an error message
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load, pathname]);

  useEffect(() => {
    const refresh = () => load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    window.addEventListener(REQUESTS_CHANGED, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener(REQUESTS_CHANGED, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  return [data, setData, load];
}

const TYPE_ICON = {
  request_received: 'incoming',
  request_accepted: 'check',
  request_declined: 'x',
  request_cancelled: 'x',
  purchase_completed: 'bag',
};

function TypeIcon({ type }) {
  const kind = TYPE_ICON[type] ?? 'incoming';
  return (
    <span className="notice__icon" data-kind={kind} aria-hidden="true">
      <svg viewBox="0 0 24 24">
        {kind === 'incoming' && <path d="M4 13h4l2 3h4l2-3h4M4 13l2-7h12l2 7v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5z" />}
        {kind === 'check' && <path d="M5 12.5l4.5 4.5L19 7.5" />}
        {kind === 'x' && <path d="M7 7l10 10M17 7L7 17" />}
        {kind === 'bag' && <path d="M6 7h12l1 14H5L6 7zm3 0a3 3 0 0 1 6 0" />}
      </svg>
    </span>
  );
}

export function NotificationBell() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [{ items, unread, loaded }, setData, load] = useNotifications(location.pathname);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const panelId = useId();

  const close = useCallback(() => setOpen(false), []);
  useDismiss({ open, onClose: close, containerRef, triggerRef });
  useEffect(close, [location.pathname, location.search, close]);

  function toggle() {
    if (!open) load(); // fresh list every time it opens
    setOpen((o) => !o);
  }

  async function openNotice(notice) {
    setOpen(false);
    if (!notice.read) {
      setData((d) => ({
        ...d,
        unread: Math.max(0, d.unread - 1),
        items: d.items.map((n) => (n._id === notice._id ? { ...n, read: true } : n)),
      }));
      notificationsApi.markRead(notice._id).catch(() => {});
    }
    if (notice.link) navigate(notice.link);
  }

  async function markAllRead() {
    const previous = { items, unread };
    setData((d) => ({ ...d, unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }));
    try {
      await notificationsApi.markAllRead();
    } catch (err) {
      setData((d) => ({ ...d, ...previous }));
      toast.error(err.message);
    }
  }

  const label = unread ? `Notifications, ${unread} unread` : 'Notifications';

  return (
    <div className="popover" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="icon-link bell"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        title="Notifications"
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="icon-link__count" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div id={panelId} className="popover__panel notices" role="region" aria-label="Notifications">
          <div className="notices__head">
            <h2 className="notices__title">Notifications</h2>
            {unread > 0 && (
              <button type="button" className="notices__mark" onClick={markAllRead}>
                Mark all as read
              </button>
            )}
          </div>

          {loaded && items.length === 0 ? (
            <div className="notices__empty">
              <p className="notices__empty-title">You’re all caught up</p>
              <p>Buy requests, replies and sales will show up here.</p>
            </div>
          ) : (
            <ul className="notices__list">
              {items.map((n) => (
                <li key={n._id}>
                  <button type="button" className="notice" data-unread={!n.read || undefined} onClick={() => openNotice(n)}>
                    <TypeIcon type={n.type} />
                    <span className="notice__body">
                      <span className="notice__message">{n.message}</span>
                      <time className="notice__time" dateTime={n.createdAt}>
                        {timeAgo(n.createdAt)}
                      </time>
                    </span>
                    {!n.read && <span className="notice__dot" aria-label="Unread" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
