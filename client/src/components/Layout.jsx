import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { REQUESTS_CHANGED, requestsApi } from '../api/requests.js';
import { useAuth } from '../hooks/useAuth.js';
import { Button } from './Button.jsx';
import { Logo } from './Logo.jsx';
import { NotificationBell } from './NotificationBell.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';
import { UserMenu } from './UserMenu.jsx';

/** Number of buy requests waiting for the signed-in seller; refreshes on navigation and on changes. */
function usePendingRequests(user, pathname) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setCount(0);
      return undefined;
    }
    const controller = new AbortController();
    const load = () =>
      requestsApi
        .summary(controller.signal)
        .then((res) => setCount(res.pendingIncoming))
        .catch(() => {}); // a badge is not worth an error message
    load();
    window.addEventListener(REQUESTS_CHANGED, load);
    return () => {
      controller.abort();
      window.removeEventListener(REQUESTS_CHANGED, load);
    };
  }, [user, pathname]);

  return count;
}

function Header() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const pending = usePendingRequests(user, location.pathname);

  // Close the mobile menu after navigating.
  useEffect(() => setOpen(false), [location.pathname]);

  const link = ({ isActive }) => `site-nav__link${isActive ? ' active' : ''}`;

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="brand" aria-label="BookLoop home">
          <Logo />
          <span className="brand__name">BookLoop</span>
        </Link>

        <div className="site-header__end">
          {user && (
            <Link
              to="/cart"
              className="icon-link"
              aria-label={`Cart, ${user.cart?.length ?? 0} ${user.cart?.length === 1 ? 'book' : 'books'}`}
              title="Cart"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.1" />
                <circle cx="9.5" cy="19.5" r="1.3" />
                <circle cx="17" cy="19.5" r="1.3" />
              </svg>
              {user.cart?.length > 0 && (
                <span className="icon-link__count" aria-hidden="true">
                  {user.cart.length}
                </span>
              )}
            </Link>
          )}
          {user && <NotificationBell />}
          <ThemeToggle />
          {user && <UserMenu />}
          <Button
            variant="ghost"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? 'Close' : 'Menu'}
            {!open && pending > 0 && <span className="site-nav__badge" aria-hidden="true">{pending}</span>}
          </Button>
        </div>

        <nav id="site-nav" className="site-nav" data-open={open} aria-label="Main">
          <NavLink to="/books" className={link}>
            Browse
          </NavLink>
          {!loading && user && (
            <>
              <NavLink
                to={pending > 0 ? '/dashboard?tab=received' : '/dashboard'}
                className={({ isActive }) => link({ isActive: isActive || location.pathname === '/dashboard' })}
              >
                My books
                {pending > 0 && (
                  <span className="site-nav__badge">
                    {pending}
                    <span className="visually-hidden"> {pending === 1 ? 'request' : 'requests'} waiting</span>
                  </span>
                )}
              </NavLink>
            </>
          )}
          {!loading && !user && (
            <NavLink to="/login" className={link}>
              Sign in
            </NavLink>
          )}
          <Button to="/sell" size="sm">
            Sell a book
          </Button>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p>BookLoop. Good books deserve a second reader.</p>
        <p className="site-footer__links">
          <Link to="/books">Browse</Link>
          <Link to="/sell">Sell a book</Link>
          <Link to="/dashboard?tab=saved">Saved books</Link>
          <Link to="/dashboard?tab=purchases">Purchases</Link>
          <Link to="/terms">Terms of Service</Link>
          <Link to="/privacy">Privacy Policy</Link>
        </p>
      </div>
    </footer>
  );
}

export function Layout() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
