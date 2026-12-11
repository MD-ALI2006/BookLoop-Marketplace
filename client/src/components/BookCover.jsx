import { useState } from 'react';
import { imageUrl } from '../api/client.js';
import { clothFor } from '../utils/cover.js';

/** A generated cloth-bound cover, used when a listing has no photo (or the photo fails to load). */
export function ClothCover({ title, author }) {
  return (
    <div className="cloth-cover" style={{ '--cover': clothFor(title) }} role="img" aria-label={`Cover of ${title}`}>
      <span className="cloth-cover__title" aria-hidden="true">
        {title}
      </span>
      <span className="cloth-cover__author" aria-hidden="true">
        {author}
      </span>
    </div>
  );
}

export function BookCover({ book, image = book.images?.[0], eager = false }) {
  const [failed, setFailed] = useState(false);

  if (!image || failed) return <ClothCover title={book.title} author={book.author} />;

  return (
    <img
      src={imageUrl(image.url)}
      alt={`Photo of ${book.title}`}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
