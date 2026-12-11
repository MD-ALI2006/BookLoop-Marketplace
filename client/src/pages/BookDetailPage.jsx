import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { imageUrl } from '../api/client.js';
import { booksApi } from '../api/books.js';
import { notifyRequestsChanged, requestsApi } from '../api/requests.js';
import { Book3D } from '../components/Book3D.jsx';
import { BookGrid } from '../components/BookTile.jsx';
import { CartButton } from '../components/CartButton.jsx';
import { Button } from '../components/Button.jsx';
import { EmptyState, ErrorState, PageLoading } from '../components/EmptyState.jsx';
import { Field } from '../components/Field.jsx';
import { Lightbox } from '../components/Lightbox.jsx';
import { SaveButton } from '../components/SaveButton.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import { BOOK_STATUS_LABEL, CONDITIONS, REQUEST_STATUS_LABEL } from '../utils/constants.js';
import { bookAge, formatDate, formatPrice, initials, savingPercent, timeAgo } from '../utils/format.js';

function Gallery({ book }) {
  const [index, setIndex] = useState(0);
  const [viewing, setViewing] = useState(false);
  const images = book.images ?? [];

  return (
    <div className="gallery">
      <Book3D
        key={images[index]?.publicId ?? 'cloth'}
        book={book}
        image={images[index]}
        onOpen={images.length ? () => setViewing(true) : undefined}
        label={`View photos of ${book.title}`}
      />
      {images.length > 1 && (
        <div className="photo-strip" role="group" aria-label="Photos">
          {images.map((img, i) => (
            <button
              key={img.publicId}
              type="button"
              className="gallery__thumb"
              aria-current={i === index}
              aria-label={`Show photo ${i + 1} of ${images.length} on the cover`}
              onClick={() => setIndex(i)}
            >
              <img src={imageUrl(img.url)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {images.length > 0 && (
        <p className="gallery__hint">Move your pointer over the book to turn it. Click it to see the photos full size.</p>
      )}
      <Lightbox images={images} startIndex={index} open={viewing} onClose={() => setViewing(false)} title={book.title} />
    </div>
  );
}

function ShareButton({ title }) {
  const toast = useToast();

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${title} on BookLoop`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch (err) {
      if (err?.name !== 'AbortError') toast.error('Couldn’t share. Copy the link from the address bar.');
    }
  }

  return (
    <button type="button" className="btn btn--ghost icon-btn" onClick={share}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
      </svg>
      Share
    </button>
  );
}

function SimilarBooks({ bookId }) {
  const { data } = useAsync((signal) => booksApi.similar(bookId, signal), [bookId]);
  if (!data?.items?.length) return null;
  return (
    <section className="similar" aria-labelledby="similar-title">
      <h2 id="similar-title" className="section-title">
        More in this subject
      </h2>
      <BookGrid books={data.items} />
    </section>
  );
}

function RequestPanel({ book, viewer, onRequested }) {
  const { user, setCartIds } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [message, setMessage] = useState('');
  const [offer, setOffer] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (viewer.isOwner) {
    return (
      <div className="panel">
        <h2 className="panel__title">This is your listing</h2>
        <p className="owner-stats">
          <span>
            <strong>{book.views ?? 0}</strong> {book.views === 1 ? 'view' : 'views'}
          </span>
          <span>Status: {BOOK_STATUS_LABEL[book.status]}</span>
        </p>
        <div className="detail__actions" style={{ marginTop: 0 }}>
          <Button to={`/books/${book._id}/edit`}>Edit listing</Button>
          <Button variant="secondary" to="/dashboard?tab=received">
            Buy requests
          </Button>
        </div>
      </div>
    );
  }

  if (book.status !== 'available') {
    return (
      <div className="panel">
        <h2 className="panel__title">{book.status === 'sold' ? 'This book has been sold' : 'This book is reserved'}</h2>
        <p className="field__hint">
          {book.status === 'sold'
            ? 'The seller has handed it over.'
            : 'The seller accepted another request. It may come back if the pickup falls through.'}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="panel">
        <h2 className="panel__title">Want this book?</h2>
        <p className="field__hint" style={{ marginBottom: 'var(--s-4)' }}>
          Sign in to send the seller a buy request. It’s free.
        </p>
        <Button to="/login" state={{ from: location.pathname }}>
          Sign in to request
        </Button>
      </div>
    );
  }

  if (viewer.myRequest?.status === 'pending' || viewer.myRequest?.status === 'accepted') {
    return (
      <div className="panel">
        <h2 className="panel__title">
          {viewer.myRequest.status === 'accepted' ? 'Your request was accepted' : 'Request sent'}
        </h2>
        <p className="field__hint" style={{ marginBottom: 'var(--s-4)' }}>
          {viewer.myRequest.status === 'accepted'
            ? 'The seller’s email and phone number are in My books. Reach out to arrange the pickup.'
            : `Sent ${timeAgo(viewer.myRequest.createdAt)}. You’ll see the seller’s email and phone number in My books once they accept.`}
        </p>
        <Button variant="secondary" to="/dashboard?tab=sent">
          View my requests
        </Button>
      </div>
    );
  }

  async function submit(e) {
    e.preventDefault();
    const nextErrors = {};
    if (offer !== '' && (!/^\d+$/.test(offer) || Number(offer) > 100000)) {
      nextErrors.offerPrice = 'Enter an offer in whole rupees';
    } else if (offer !== '' && Number(offer) > book.price) {
      nextErrors.offerPrice = `Your offer can’t be more than the asking price of ₹${book.price}`;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await requestsApi.create({
        bookId: book._id,
        message: message.trim(),
        offerPrice: offer === '' ? undefined : Number(offer),
      });
      toast.success('Request sent to the seller');
      notifyRequestsChanged();
      // The server takes a directly requested book out of the cart; mirror that locally.
      if (user.cart?.includes(book._id)) setCartIds(user.cart.filter((id) => id !== book._id));
      onRequested();
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2 className="panel__title">Send a buy request</h2>
      <div className="form-grid">
        <Field
          label="Your offer"
          optional
          hint={`Leave empty to pay the asking price of ${formatPrice(book.price)}.`}
          error={errors.offerPrice}
        >
          <input
            className="input"
            inputMode="numeric"
            placeholder={String(book.price)}
            value={offer}
            onChange={(e) => setOffer(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <Field label="Message to the seller" optional error={errors.message}>
          <textarea
            className="textarea"
            rows={3}
            maxLength={500}
            placeholder="When and where can you meet? e.g. Library entrance, Friday after 3 pm"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={submitting} block>
          Send request
        </Button>
        <div className="panel__or">
          <span>or buy several books at once</span>
        </div>
        <CartButton bookId={book._id} />
        {viewer.myRequest && (
          <p className="field__hint">
            Your earlier request was {REQUEST_STATUS_LABEL[viewer.myRequest.status].toLowerCase()}. You can send a new one.
          </p>
        )}
      </div>
    </form>
  );
}

export default function BookDetailPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useAsync((signal) => booksApi.get(id, signal), [id]);
  useDocumentTitle(data?.book.title ?? 'Book');

  if (loading && !data) return <PageLoading />;
  if (error?.status === 404 || error?.status === 400) {
    return (
      <div className="container page">
        <EmptyState title="This listing isn’t here" action={<Button to="/books">Browse other books</Button>}>
          It may have been removed by the seller, or the link is incomplete.
        </EmptyState>
      </div>
    );
  }
  if (error) {
    return (
      <div className="container page">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }

  const { book, viewer } = data;
  const saving = savingPercent(book.price, book.mrp);
  const condition = CONDITIONS.find((c) => c.value === book.condition);

  return (
    <div className="container page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/books">Books</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/books?category=${encodeURIComponent(book.category)}`}>{book.category}</Link>
      </nav>

      <article className="detail">
        <Gallery book={book} />

        <div>
          {book.status !== 'available' && (
            <span className="status" data-status={book.status} style={{ marginBottom: 'var(--s-3)' }}>
              {BOOK_STATUS_LABEL[book.status]}
            </span>
          )}
          <h1 className="detail__title">{book.title}</h1>
          <p className="detail__author">{book.author}</p>

          <div className="detail__price">
            <span className="price-tag price">{formatPrice(book.price)}</span>
            {book.mrp > book.price && (
              <span className="price__mrp">MRP {formatPrice(book.mrp)}</span>
            )}
            {saving && <span className="detail__saving">{saving}% below MRP</span>}
          </div>

          <dl className="specs">
            <dt>Condition</dt>
            <dd>
              <span className="condition" data-condition={book.condition}>
                {condition?.label}
              </span>
              <span className="field__hint"> – {condition?.description}</span>
            </dd>
            {book.edition && (
              <>
                <dt>Edition</dt>
                <dd>{book.edition}</dd>
              </>
            )}
            {book.isbn && (
              <>
                <dt>ISBN</dt>
                <dd>{book.isbn}</dd>
              </>
            )}
            {book.purchaseYear && (
              <>
                <dt>Age</dt>
                <dd>
                  {bookAge(book.purchaseYear)}
                  <span className="field__hint"> – got it in {book.purchaseYear}</span>
                </dd>
              </>
            )}
            <dt>Pickup</dt>
            <dd>{book.location}</dd>
            <dt>Listed</dt>
            <dd>
              <time dateTime={book.createdAt}>{formatDate(book.createdAt)}</time>
            </dd>
          </dl>

          {!viewer.isOwner && (
            <div className="detail__actions">
              <SaveButton bookId={book._id} title={book.title} variant="button" />
              <ShareButton title={book.title} />
            </div>
          )}

          {book.description && <p className="detail__desc measure">{book.description}</p>}

          <div className="seller">
            <span className="avatar" aria-hidden="true">
              {initials(book.seller?.name)}
            </span>
            <div>
              <p className="seller__name">
                Sold by{' '}
                {book.seller?._id ? <Link to={`/sellers/${book.seller._id}`}>{book.seller.name}</Link> : book.seller?.name}
              </p>
              <p className="seller__meta">
                {book.seller?.college ? `${book.seller.college}, ` : ''}on BookLoop since{' '}
                {new Date(book.seller?.createdAt).getFullYear()}
              </p>
            </div>
          </div>

          <RequestPanel book={book} viewer={viewer} onRequested={reload} />
        </div>
      </article>

      <SimilarBooks bookId={book._id} />
    </div>
  );
}
