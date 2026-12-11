import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../hooks/useToast.js';

function Heart({ filled }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="heart" data-filled={filled}>
      <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.6 3.8 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.3 0 5.6 3.1 4.4 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" />
    </svg>
  );
}

/**
 * Save-for-later toggle. `variant="icon"` floats over a cover; `variant="button"` is a
 * labelled button for the detail page. Signed-out visitors are sent to sign in first.
 */
export function SaveButton({ bookId, title, variant = 'icon' }) {
  const { user, toggleSaved } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const saved = Boolean(user?.saved?.includes(bookId));

  async function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.success('Sign in to save books for later');
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const nowSaved = await toggleSaved(bookId);
      if (variant === 'button') toast.success(nowSaved ? 'Saved to My books' : 'Removed from saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const label = saved ? `Remove ${title} from saved` : `Save ${title} for later`;

  if (variant === 'button') {
    return (
      <button type="button" className="btn btn--secondary save-btn" aria-pressed={saved} onClick={onClick} disabled={busy}>
        <Heart filled={saved} />
        {saved ? 'Saved' : 'Save'}
      </button>
    );
  }

  return (
    <button type="button" className="save-icon" aria-pressed={saved} aria-label={label} title={label} onClick={onClick}>
      <Heart filled={saved} />
    </button>
  );
}
