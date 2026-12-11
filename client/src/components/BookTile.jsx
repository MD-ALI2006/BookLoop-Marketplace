import { Link } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { CONDITION_LABEL } from '../utils/constants.js';
import { formatPrice } from '../utils/format.js';
import { BookCover } from './BookCover.jsx';
import { SaveButton } from './SaveButton.jsx';

export function BookTile({ book, showSave = true }) {
  const { user } = useAuth();
  const sellerId = book.seller?._id ?? book.seller;
  const isOwn = Boolean(user && sellerId && String(sellerId) === user._id);
  // The save button is a sibling of the link (not inside it): nested interactive
  // elements are invalid HTML and confuse screen readers.
  return (
    <article className="book-tile">
      <Link to={`/books/${book._id}`} className="book-tile__link">
        <div className="book-tile__cover">
          <BookCover book={book} />
        </div>
        <div>
          <h3 className="book-tile__title">{book.title}</h3>
          <p className="book-tile__author">{book.author}</p>
        </div>
        <div className="book-tile__meta">
          <span className="price">{formatPrice(book.price)}</span>
          {book.mrp > book.price && (
            <span className="price__mrp">
              <span className="visually-hidden">MRP </span>
              {formatPrice(book.mrp)}
            </span>
          )}
          <span className="condition" data-condition={book.condition}>
            {CONDITION_LABEL[book.condition]}
          </span>
          {book.status && book.status !== 'available' && (
            <span className="status" data-status={book.status}>
              {book.status === 'sold' ? 'Sold' : 'Reserved'}
            </span>
          )}
        </div>
      </Link>
      {showSave && !isOwn && <SaveButton bookId={book._id} title={book.title} />}
    </article>
  );
}

export function BookGrid({ books, loading, skeletonCount = 8, showSave = true }) {
  if (loading && !books?.length) {
    return (
      <div className="book-grid" aria-busy="true" aria-label="Loading books">
        {Array.from({ length: skeletonCount }, (_, i) => (
          <div key={i} className="book-tile">
            <div className="book-tile__cover skeleton" />
            <div className="skeleton" style={{ height: 16, width: '80%' }} />
            <div className="skeleton" style={{ height: 12, width: '50%' }} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="book-grid" aria-busy={loading || undefined}>
      {books.map((book) => (
        <BookTile key={book._id} book={book} showSave={showSave} />
      ))}
    </div>
  );
}
