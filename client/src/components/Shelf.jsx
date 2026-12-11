import { Link } from 'react-router';
import { clothFor, spineSize } from '../utils/cover.js';
import { formatPrice } from '../utils/format.js';

/**
 * The newest listings as 3D books standing on a shelf. Each spine is a real link; hovering
 * or focusing one pulls it off the shelf and turns it so you can read its cover.
 * On first load the books settle onto the shelf one after another.
 */
export function Shelf({ books, loading }) {
  const items = loading ? Array.from({ length: 9 }, (_, i) => ({ _id: `ph-${i}`, placeholder: true })) : books;

  return (
    <figure className="shelf" aria-label="Recently listed books">
      <div className="shelf__row">
        {items.map((book, i) => {
          const { width, height } = spineSize(book.title ?? book._id);
          const style = {
            '--w': `${width}px`,
            '--h': `${height}%`,
            '--cover': clothFor(book.title ?? ''),
            '--i': i,
          };
          const lean = i === items.length - 1 && items.length > 3;

          if (book.placeholder) {
            return <span key={book._id} className="spine spine--placeholder skeleton" style={style} />;
          }

          return (
            <Link
              key={book._id}
              to={`/books/${book._id}`}
              className={`spine${lean ? ' spine--lean' : ''}`}
              style={style}
              aria-label={`${book.title} by ${book.author}, ${formatPrice(book.price)}`}
            >
              <span className="spine__title" aria-hidden="true">
                {book.title}
              </span>
              <span className="spine__price" aria-hidden="true">
                {formatPrice(book.price)}
              </span>
              <span className="spine__top" aria-hidden="true" />
              <span className="spine__cover" aria-hidden="true">
                <span className="spine__cover-title">{book.title}</span>
                <span className="spine__cover-author">{book.author}</span>
              </span>
            </Link>
          );
        })}
      </div>
      <div className="shelf__board" />
    </figure>
  );
}
