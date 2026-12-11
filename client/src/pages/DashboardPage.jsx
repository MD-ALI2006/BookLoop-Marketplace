import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { booksApi } from '../api/books.js';
import { notifyRequestsChanged, requestsApi } from '../api/requests.js';
import { savedApi } from '../api/users.js';
import { BookCover } from '../components/BookCover.jsx';
import { BookGrid } from '../components/BookTile.jsx';
import { Button } from '../components/Button.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState, ErrorState, PageLoading } from '../components/EmptyState.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import { BOOK_STATUS_LABEL, CONDITION_LABEL, REQUEST_STATUS_LABEL } from '../utils/constants.js';
import { bookAge, formatDate, formatPhone, formatPrice, timeAgo } from '../utils/format.js';

const TABS = [
  { id: 'listings', label: 'My listings' },
  { id: 'received', label: 'Requests received' },
  { id: 'sent', label: 'Requests sent' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'saved', label: 'Saved' },
];

function Cover({ book }) {
  return (
    <div className="dash-item__cover">
      {book ? <BookCover book={book} /> : null}
    </div>
  );
}

function Listings({ listings }) {
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const { data, error, loading, reload, setData } = listings;

  async function changeStatus(book, status) {
    setBusyId(book._id);
    try {
      await booksApi.update(book._id, { status });
      setData((d) => ({ items: d.items.map((b) => (b._id === book._id ? { ...b, status } : b)) }));
      toast.success(`Marked as ${BOOK_STATUS_LABEL[status].toLowerCase()}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    const book = toDelete;
    setBusyId(book._id);
    try {
      await booksApi.remove(book._id);
      setData((d) => ({ items: d.items.filter((b) => b._id !== book._id) }));
      toast.success('Listing deleted');
      setToDelete(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (loading && !data) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data.items.length) {
    return (
      <EmptyState title="You haven’t listed anything yet" action={<Button to="/sell">List your first book</Button>}>
        Books you list show up here, with any buy requests waiting for you.
      </EmptyState>
    );
  }

  return (
    <>
      <ul className="dash-list">
        {data.items.map((book) => (
          <li key={book._id} className="dash-item">
            <Cover book={book} />
            <div>
              <Link to={`/books/${book._id}`} className="dash-item__title">
                {book.title}
              </Link>
              <div className="dash-item__meta">
                <span className="price">{formatPrice(book.price)}</span>
                <span>Listed {timeAgo(book.createdAt)}</span>
                <span>
                  {book.views ?? 0} {book.views === 1 ? 'view' : 'views'}
                </span>
                {book.pendingRequests > 0 && (
                  <span className="status" data-status="pending">
                    {book.pendingRequests} {book.pendingRequests === 1 ? 'request' : 'requests'} waiting
                  </span>
                )}
              </div>
            </div>
            <div className="dash-item__actions">
              <label>
                <span className="visually-hidden">Status of {book.title}</span>
                <select
                  className="select"
                  value={book.status}
                  disabled={busyId === book._id}
                  onChange={(e) => changeStatus(book, e.target.value)}
                >
                  {Object.entries(BOOK_STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <Button variant="secondary" size="sm" to={`/books/${book._id}/edit`}>
                Edit
              </Button>
              <Button variant="danger" size="sm" onClick={() => setToDelete(book)} disabled={busyId === book._id}>
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this listing?"
        confirmLabel="Delete listing"
        busy={Boolean(toDelete) && busyId === toDelete?._id}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        “{toDelete?.title}” and its photos will be removed, and any open requests for it will be cancelled. This
        can’t be undone.
      </ConfirmDialog>
    </>
  );
}

/** Email and phone of the other person, shown once a request is accepted. */
function Contact({ person, children }) {
  const first = person.name.split(' ')[0];
  return (
    <p className="dash-item__contact">
      {children ?? <>Contact {first} to arrange the pickup: </>}
      <a className="text-link" href={`mailto:${person.email}`}>
        {person.email}
      </a>
      {person.phone ? (
        <>
          {' · '}
          <a className="text-link" href={`tel:+91${person.phone}`}>
            {formatPhone(person.phone)}
          </a>
        </>
      ) : (
        <span className="field__hint"> · no phone number added yet</span>
      )}
    </p>
  );
}

function RequestList({ requests, mode, onChanged }) {
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const { data, error, loading, reload } = requests;
  const received = mode === 'received';

  async function respond(req, status) {
    setBusyId(req._id);
    try {
      await requestsApi.respond(req._id, status);
      toast.success(
        status === 'accepted'
          ? 'Request accepted. You can now see the buyer’s email.'
          : status === 'declined'
            ? 'Request declined'
            : 'Request cancelled',
      );
      onChanged();
      notifyRequestsChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  // Seller confirms the pickup happened: the book is marked sold and the sale goes into the
  // buyer's purchase history.
  async function markHandedOver(req) {
    setBusyId(req._id);
    try {
      await booksApi.update(req.book._id, { status: 'sold' });
      toast.success(`Marked as sold to ${req.buyer.name.split(' ')[0]}`);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (loading && !data) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data.items.length) {
    return received ? (
      <EmptyState title="No requests yet">When a buyer wants one of your books, their request appears here.</EmptyState>
    ) : (
      <EmptyState title="You haven’t requested any books" action={<Button to="/books">Browse books</Button>}>
        Find a book and send the seller a request. You’ll track it here.
      </EmptyState>
    );
  }

  return (
    <ul className="dash-list">
      {data.items.map((req) => {
        const person = received ? req.buyer : req.seller;
        return (
          <li key={req._id} className="dash-item">
            <Cover book={req.book} />
            <div>
              {req.book ? (
                <Link to={`/books/${req.book._id}`} className="dash-item__title">
                  {req.book.title}
                </Link>
              ) : (
                <span className="dash-item__title">Listing removed</span>
              )}
              <div className="dash-item__meta">
                <span className="status" data-status={req.status}>
                  {received && req.status === 'completed' ? 'Sold' : REQUEST_STATUS_LABEL[req.status]}
                </span>
                <span>
                  {received ? 'From' : 'Seller:'} {person?.name}
                  {person?.college ? `, ${person.college}` : ''}
                </span>
                {req.offerPrice != null && <span>Offer {formatPrice(req.offerPrice)}</span>}
                <span>{timeAgo(req.createdAt)}</span>
              </div>
              {req.message && <p className="dash-item__message">{req.message}</p>}
              {req.status === 'accepted' && person?.email && <Contact person={person} />}
              {req.status === 'completed' && (
                <p className="dash-item__contact field__hint">
                  {received ? `Sold to ${person?.name}.` : 'You bought this book. It’s in your purchases.'}
                </p>
              )}
            </div>
            <div className="dash-item__actions">
              {received && req.status === 'pending' && (
                <>
                  <Button size="sm" loading={busyId === req._id} onClick={() => respond(req, 'accepted')}>
                    Accept
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busyId === req._id} onClick={() => respond(req, 'declined')}>
                    Decline
                  </Button>
                </>
              )}
              {received && req.status === 'accepted' && req.book?.status === 'reserved' && (
                <Button size="sm" variant="secondary" loading={busyId === req._id} onClick={() => markHandedOver(req)}>
                  Mark as handed over
                </Button>
              )}
              {!received && req.status === 'completed' && (
                <Button size="sm" variant="ghost" to="/dashboard?tab=purchases">
                  View purchase
                </Button>
              )}
              {!received && req.status === 'pending' && (
                <Button variant="ghost" size="sm" loading={busyId === req._id} onClick={() => respond(req, 'cancelled')}>
                  Cancel request
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Purchases({ purchases }) {
  const { data, error, loading, reload } = purchases;

  if (loading && !data) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data.items.length) {
    return (
      <EmptyState title="No purchases yet" action={<Button to="/books">Browse books</Button>}>
        When a seller hands a book over to you and marks it sold, it’s recorded here with its details and the
        seller’s contact information.
      </EmptyState>
    );
  }

  const total = data.items.reduce((sum, p) => sum + (p.purchase?.price ?? 0), 0);

  return (
    <>
      <p className="purchases__summary">
        {data.items.length} {data.items.length === 1 ? 'book' : 'books'} bought for {formatPrice(total)} in total
      </p>
      <ul className="dash-list">
        {data.items.map((p) => {
          const item = p.purchase ?? {};
          // The listing may have been edited or deleted since; the snapshot is what was bought.
          const coverBook = { title: item.title, author: item.author, images: item.image?.url ? [item.image] : [] };
          return (
            <li key={p._id} className="dash-item">
              <div className="dash-item__cover">
                <BookCover book={coverBook} />
              </div>
              <div>
                {p.book ? (
                  <Link to={`/books/${p.book._id}`} className="dash-item__title">
                    {item.title}
                  </Link>
                ) : (
                  <span className="dash-item__title">{item.title}</span>
                )}
                <p className="dash-item__author">{item.author}</p>
                <div className="dash-item__meta">
                  <span className="price">{formatPrice(item.price)}</span>
                  <span>
                    Bought <time dateTime={item.completedAt}>{formatDate(item.completedAt)}</time>
                  </span>
                  {item.condition && <span>{CONDITION_LABEL[item.condition]}</span>}
                  {item.category && <span>{item.category}</span>}
                  {item.purchaseYear && <span>{bookAge(item.purchaseYear, new Date(item.completedAt))} when bought</span>}
                </div>
                {p.seller && (
                  <Contact person={p.seller}>
                    Sold by {p.seller.name}
                    {p.seller.college ? `, ${p.seller.college}` : ''}:{' '}
                  </Contact>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function SavedBooks({ saved }) {
  const { user } = useAuth();
  const { data, error, loading, reload } = saved;

  if (loading && !data) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  // Hide books un-saved since the list loaded (the heart updates the user's saved ids instantly).
  const items = data.items.filter((b) => user.saved?.includes(b._id));
  if (!items.length) {
    return (
      <EmptyState title="Nothing saved yet" action={<Button to="/books">Browse books</Button>}>
        Tap the heart on any book to keep it here while you decide.
      </EmptyState>
    );
  }
  return <BookGrid books={items} />;
}

export default function DashboardPage() {
  useDocumentTitle('My books');
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'listings';

  // All three lists load up front so the tab counts are accurate.
  const listings = useAsync((signal) => booksApi.mine(signal), []);
  const received = useAsync((signal) => requestsApi.incoming(signal), []);
  const sent = useAsync((signal) => requestsApi.outgoing(signal), []);
  const saved = useAsync((signal) => savedApi.list(signal), []);
  const purchases = useAsync((signal) => requestsApi.purchases(signal), []);

  const pendingReceived = received.data?.items.filter((r) => r.status === 'pending').length ?? 0;
  const counts = {
    listings: listings.data?.items.length,
    received: pendingReceived || undefined,
    sent: sent.data?.items.length,
    purchases: purchases.data?.items.length || undefined,
    saved: user.saved?.length || undefined,
  };

  function selectTab(id) {
    setParams(id === 'listings' ? {} : { tab: id }, { replace: true });
  }

  function handleTabKey(e) {
    const index = TABS.findIndex((t) => t.id === tab);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const next = TABS[(index + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
      selectTab(next.id);
      document.getElementById(`tab-${next.id}`)?.focus();
    }
  }

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">My books</h1>
          <p className="page-sub">Signed in as {user.name}</p>
        </div>
        <Button to="/sell">List a book</Button>
      </header>

      <div className="tabs" role="tablist" aria-label="Dashboard sections" onKeyDown={handleTabKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => selectTab(t.id)}
          >
            {t.label}
            {counts[t.id] != null && <span className="tab__count">{counts[t.id]}</span>}
          </button>
        ))}
      </div>

      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'listings' && <Listings listings={listings} />}
        {tab === 'received' && (
          <RequestList
            requests={received}
            mode="received"
            onChanged={() => {
              received.reload();
              listings.reload(); // accepting reserves the book and changes pending counts
            }}
          />
        )}
        {tab === 'sent' && <RequestList requests={sent} mode="sent" onChanged={sent.reload} />}
        {tab === 'purchases' && <Purchases purchases={purchases} />}
        {tab === 'saved' && <SavedBooks saved={saved} />}
      </div>
    </div>
  );
}
