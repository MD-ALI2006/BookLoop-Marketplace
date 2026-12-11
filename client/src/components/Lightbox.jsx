import { useEffect, useRef, useState } from 'react';
import { imageUrl } from '../api/client.js';

/** Full-size photo viewer on a native <dialog>: Esc closes, arrow keys switch photos. */
export function Lightbox({ images, startIndex = 0, open, onClose, title }) {
  const ref = useRef(null);
  const [index, setIndex] = useState(startIndex);
  const count = images.length;

  useEffect(() => {
    if (open) setIndex(startIndex);
  }, [open, startIndex]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function step(delta) {
    setIndex((i) => (i + delta + count) % count);
  }

  function onKeyDown(e) {
    if (count < 2) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  }

  const image = images[index];

  return (
    <dialog
      ref={ref}
      className="lightbox"
      onClose={onClose}
      onKeyDown={onKeyDown}
      onClick={(e) => e.target === ref.current && onClose()} // click on backdrop
      aria-label={`Photos of ${title}`}
    >
      {image && (
        <figure className="lightbox__figure">
          <img src={imageUrl(image.url)} alt={`Photo ${index + 1} of ${count} of ${title}`} />
          <figcaption>
            Photo {index + 1} of {count}
          </figcaption>
        </figure>
      )}
      {count > 1 && (
        <>
          <button type="button" className="lightbox__nav lightbox__nav--prev" onClick={() => step(-1)} aria-label="Previous photo">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button type="button" className="lightbox__nav lightbox__nav--next" onClick={() => step(1)} aria-label="Next photo">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </>
      )}
      <button type="button" className="lightbox__close" onClick={onClose} aria-label="Close photos">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </dialog>
  );
}
