import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { useDismiss } from '../hooks/useDismiss.js';
import { useToast } from '../hooks/useToast.js';
import { initials } from '../utils/format.js';

const ICONS = {
  books: (
    <path d="M4 19.5V5a2 2 0 0 1 2-2h12v15H6a2 2 0 0 0-2 2zm0 0A2 2 0 0 0 6 22h12v-4M9 7h6" />
  ),
  bag: <path d="M6 7h12l1 14H5L6 7zm3 0a3 3 0 0 1 6 0" />,
  heart: (
    <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.6 3.8 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.3 0 5.6 3.1 4.4 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" />
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
};

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/** Round button with the user's initials; opens a menu with their account links and sign-out. */
export function UserMenu() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();

  const close = useCallback(() => setOpen(false), []);
  useDismiss({ open, onClose: close, containerRef, triggerRef });
  useEffect(close, [location.pathname, location.search, close]);

  async function handleLogout() {
    setOpen(false);
    await logout();
    toast.success('Signed out');
    navigate('/');
  }

  return (
    <div className="popover" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="avatar-btn"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account menu for ${user.name}`}
        title={user.name}
        onClick={() => setOpen((o) => !o)}
      >
        {initials(user.name)}
      </button>

      {open && (
        <div id={menuId} className="popover__panel user-menu">
          <div className="user-menu__head">
            <span className="avatar user-menu__avatar" aria-hidden="true">
              {initials(user.name)}
            </span>
            <div className="user-menu__who">
              <p className="user-menu__name">{user.name}</p>
              <p className="user-menu__email">{user.email}</p>
            </div>
          </div>
          <nav aria-label="Account">
            <Link to="/dashboard" className="user-menu__item">
              <Icon name="books" />
              My books
            </Link>
            <Link to="/dashboard?tab=purchases" className="user-menu__item">
              <Icon name="bag" />
              Purchases
            </Link>
            <Link to="/dashboard?tab=saved" className="user-menu__item">
              <Icon name="heart" />
              Saved books
            </Link>
            <Link to="/account" className="user-menu__item">
              <Icon name="settings" />
              Account settings
            </Link>
          </nav>
          <div className="user-menu__foot">
            <button type="button" className="user-menu__item" onClick={handleLogout}>
              <Icon name="logout" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
