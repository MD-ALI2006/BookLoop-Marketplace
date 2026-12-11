import { useState } from 'react';
import { UPLOAD } from '../utils/constants.js';
import { newItem, revokeItem } from '../utils/photoItems.js';

/**
 * Pick up to 4 photos with previews. Items are either existing photos or new files, so the
 * same picker serves "Sell" and "Edit listing". Type and size are checked before upload for
 * instant feedback; the server checks again (including each file's real contents).
 */
export function ImagePicker({ items, onChange, error, onError }) {
  const [dragging, setDragging] = useState(false);

  function add(list) {
    const incoming = Array.from(list);
    const isValid = (f) => UPLOAD.types.includes(f.type) && f.size <= UPLOAD.maxBytes;
    const rejected = incoming.find((f) => !isValid(f));
    const valid = incoming.filter(isValid);
    const room = UPLOAD.maxFiles - items.length;

    if (rejected) {
      onError(
        !UPLOAD.types.includes(rejected.type)
          ? `"${rejected.name}" is not a JPG, PNG or WebP image`
          : `"${rejected.name}" is larger than 5 MB`,
      );
    } else if (valid.length > room) {
      onError(`You can add up to ${UPLOAD.maxFiles} photos`);
    } else {
      onError(null);
    }
    onChange([...items, ...valid.slice(0, Math.max(0, room)).map(newItem)]);
  }

  function remove(index) {
    revokeItem(items[index]);
    onChange(items.filter((_, i) => i !== index));
  }

  /** Swap a photo with its neighbour; moving to position 1 makes it the cover. */
  function move(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div>
      <div className="picker">
        {items.map((item, i) => (
          <div key={item.key} className="picker__slot">
            <img src={item.url} alt={`Photo ${i + 1}`} />
            {i === 0 && <span className="picker__first">Cover</span>}
            {items.length > 1 && (
              <div className="picker__moves">
                {i > 0 && (
                  <button
                    type="button"
                    className="picker__move"
                    onClick={() => move(i, -1)}
                    aria-label={i === 1 ? `Make photo ${i + 1} the cover` : `Move photo ${i + 1} earlier`}
                    title={i === 1 ? 'Make cover' : 'Move earlier'}
                  >
                    <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M9 2L4 7l5 5" stroke="currentColor" strokeWidth="2" fill="none" />
                    </svg>
                  </button>
                )}
                {i < items.length - 1 && (
                  <button
                    type="button"
                    className="picker__move"
                    onClick={() => move(i, 1)}
                    aria-label={`Move photo ${i + 1} later`}
                    title="Move later"
                  >
                    <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M5 2l5 5-5 5" stroke="currentColor" strokeWidth="2" fill="none" />
                    </svg>
                  </button>
                )}
              </div>
            )}
            <button type="button" className="picker__remove" onClick={() => remove(i)} aria-label={`Remove photo ${i + 1}`}>
              <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
        ))}

        {items.length < UPLOAD.maxFiles && (
          <label
            className="picker__add"
            data-dragging={dragging}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              add(e.dataTransfer.files);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M21 16l-5-5-8 8" />
            </svg>
            {items.length ? 'Add another' : 'Add photos'}
            <span className="field__hint">or drop them here</span>
            <input
              type="file"
              accept={UPLOAD.types.join(',')}
              multiple
              className="visually-hidden"
              aria-invalid={error ? 'true' : undefined}
              onChange={(e) => {
                add(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
      {error && (
        <p className="field__error" style={{ marginTop: 'var(--s-2)' }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
