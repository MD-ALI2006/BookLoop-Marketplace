import { useState } from 'react';
import { Link } from 'react-router';
import { cartApi } from '../api/cart.js';
import { BookCover } from '../components/BookCover.jsx';
import { Button } from '../components/Button.jsx';
import { EmptyState, ErrorState, PageLoading } from '../components/EmptyState.jsx';
import { Field } from '../components/Field.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import { CONDITION_LABEL } from '../utils/constants.js';
import { bookAge, formatPrice } from '../utils/format.js';

/** Groups cart books by seller, keeping the order books were added. */
function bySeller(books) {
  const groups = new Map();
  for (const book of books) {
    const key = book.seller?._id ?? 'unknown';
    if (!groups.has(key)) groups.set(key, { seller: book.seller, books: [] });
    groups.get(key).books.push(book);
  }
  return [...groups.values()];
}

function CheckoutResult({ result }) {
  const { placed, skipped } = result;
  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">{placed.length ? 'Requests sent' : 'Nothing was sent'}</h1>
          <p className="page-sub">
            {placed.length
              ? `${placed.length} ${placed.length === 1 ? 'seller has' : 'sellers have'} your buy request. Once a seller accepts, you’ll see their email and phone number in My books.`
              : 'None of the books in your cart could be requested.'}
          </p>
        </div>
      </header>

      {placed.length > 0 && (
        <section className="checkout-result" aria-labelledby="placed-title">
          <h2 id="placed-title" className="section-title">Sent</h2>
          <ul>
            {placed.map((p) => (
              <li key={p.requestId}>
                <span className="status" data-status="accepted">Sent</span>
                <Link to={`/books/${p.bookId}`} className="text-link">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {skipped.length > 0 && (
        <section className="checkout-result" aria-labelledby="skipped-title">
          <h2 id="skipped-title" className="section-title">Not sent</h2>
          <ul>
            {skipped.map((s) => (
              <li key={String(s.bookId)}>
                <span className="status" data-status="declined">Skipped</span>
                <span>
                  {s.title ?? 'A removed listing'} <span className="field__hint">– {s.reason}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="form-actions">
        <Button to="/dashboard?tab=sent">View my requests</Button>
        <Button variant="ghost" to="/books">
          Keep browsing
        </Button>
      </div>
    </div>
  );
}

export default function CartPage() {
  useDocumentTitle('Your cart');
  const { user, removeFromCart, setCartIds } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useAsync((signal) => cartApi.list(signal), []);
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [result, setResult] = useState(null);

  if (result) return <CheckoutResult result={result} />;
  if (loading && !data) return <PageLoading />;
  if (error) {
    return (
      <div className="container page">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }

  // Books removed since the list loaded disappear straight away.
  const books = data.items.filter((b) => user.cart?.includes(b._id));
  const available = books.filter((b) => b.status === 'available');
  const total = available.reduce((sum, b) => sum + b.price, 0);
  const groups = bySeller(books);

  async function remove(book) {
    setBusyId(book._id);
    try {
      await removeFromCart(book._id);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function checkout(e) {
    e.preventDefault();
    setCheckingOut(true);
    try {
      const res = await cartApi.checkout({ message: message.trim() });
      setCartIds(res.cart);
      setResult(res);
      window.scrollTo({ top: 0 });
    } catch (err) {
      toast.error(err.message);
      reload();
    } finally {
      setCheckingOut(false);
    }
  }

  if (!books.length) {
    return (
      <div className="container page">
        <header className="page-head">
          <h1 className="page-title">Your cart</h1>
        </header>
        <EmptyState title="Your cart is empty" action={<Button to="/books">Browse books</Button>}>
          Add books from any number of sellers, then send all your buy requests in one go.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Your cart</h1>
          <p className="page-sub">
            {books.length} {books.length === 1 ? 'book' : 'books'} from {groups.length}{' '}
            {groups.length === 1 ? 'seller' : 'sellers'}
          </p>
        </div>
      </header>

      <div className="cart">
        <div className="cart__groups">
          {groups.map((group) => (
            <section key={group.seller?._id ?? 'unknown'} className="cart-group" aria-label={`From ${group.seller?.name ?? 'a seller'}`}>
              <h2 className="cart-group__title">
                From {group.seller?.name ?? 'a seller'}
                {group.seller?.college && <span className="field__hint"> · {group.seller.college}</span>}
              </h2>
              <ul className="dash-list">
                {group.books.map((book) => {
                  const unavailable = book.status !== 'available';
                  const age = bookAge(book.purchaseYear);
                  return (
                    <li key={book._id} className="dash-item" data-unavailable={unavailable || undefined}>
                      <div className="dash-item__cover">
                        <BookCover book={book} />
                      </div>
                      <div>
                        <Link to={`/books/${book._id}`} className="dash-item__title">
                          {book.title}
                        </Link>
                        <p className="dash-item__author">{book.author}</p>
                        <div className="dash-item__meta">
                          <span className="price">{formatPrice(book.price)}</span>
                          <span>{CONDITION_LABEL[book.condition]}</span>
                          {age && <span>{age}</span>}
                          <span>Pickup: {book.location}</span>
                          {unavailable && (
                            <span className="status" data-status="declined">
                              No longer available
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="dash-item__actions">
                        <Button variant="ghost" size="sm" loading={busyId === book._id} onClick={() => remove(book)}>
                          Remove
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <aside className="cart__summary panel" aria-label="Checkout">
          <h2 className="panel__title">Summary</h2>
          <dl className="cart__totals">
            <dt>Books to request</dt>
            <dd>{available.length}</dd>
            <dt>Total at pickup</dt>
            <dd className="cart__total">{formatPrice(total)}</dd>
          </dl>
          <form onSubmit={checkout} className="form-grid">
            <Field label="Message to the sellers" optional hint="Sent with every request.">
              <textarea
                className="textarea"
                rows={3}
                maxLength={500}
                placeholder="e.g. I can meet at the library any weekday after 3 pm"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </Field>
            {!user.phone && (
              <p className="alert alert--info">
                Sellers can’t see a phone number for you yet.{' '}
                <Link to="/account" className="text-link">
                  Add one
                </Link>{' '}
                so they can call you about the pickup.
              </p>
            )}
            <Button type="submit" block loading={checkingOut} disabled={!available.length}>
              {available.length
                ? `Send ${available.length} buy ${available.length === 1 ? 'request' : 'requests'}`
                : 'Nothing available to request'}
            </Button>
            <p className="field__hint">
              No payment now. Each seller gets a buy request at the listed price; you pay in person when you pick
              the book up.
            </p>
          </form>
        </aside>
      </div>
    </div>
  );
}
