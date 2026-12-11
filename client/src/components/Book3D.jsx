import { useEffect, useRef } from 'react';
import { clothFor } from '../utils/cover.js';
import { BookCover } from './BookCover.jsx';

const REST = { rx: 4, ry: 24 }; // resting angle: front cover with the spine turned toward you

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A CSS 3D book: front cover (photo or cloth), spine with the title, page block on three
 * edges and a back board. It turns to follow the pointer and settles back when it leaves.
 * Pure CSS transforms, so it is GPU-composited and needs no WebGL.
 *
 * When `onOpen` is given the book is a button (e.g. to open the photo viewer).
 */
export function Book3D({ book, image, onOpen, label }) {
  const innerRef = useRef(null);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function setAngles(rx, ry, tracking) {
    const el = innerRef.current;
    if (!el) return;
    el.style.setProperty('--rx', `${rx}deg`);
    el.style.setProperty('--ry', `${ry}deg`);
    el.classList.toggle('is-tracking', tracking);
  }

  function handleMove(e) {
    if (prefersReducedMotion() || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5; // -0.5 … 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => setAngles(REST.rx - y * 16, REST.ry - 10 + x * 44, true));
  }

  function handleLeave() {
    cancelAnimationFrame(frame.current);
    setAngles(REST.rx, REST.ry, false);
  }

  const Tag = onOpen ? 'button' : 'div';

  return (
    <div className="book3d-stage" onPointerMove={handleMove} onPointerLeave={handleLeave}>
      <Tag
        type={onOpen ? 'button' : undefined}
        className="book3d"
        onClick={onOpen}
        aria-label={onOpen ? label : undefined}
        style={{ '--cover': clothFor(book.title) }}
      >
        <span className="book3d__inner" ref={innerRef}>
          <span className="book3d__face book3d__front">
            <BookCover book={book} image={image} eager />
          </span>
          <span className="book3d__face book3d__back" aria-hidden="true" />
          <span className="book3d__face book3d__spine" aria-hidden="true">
            <span>{book.title}</span>
          </span>
          <span className="book3d__face book3d__edge book3d__edge--fore" aria-hidden="true" />
          <span className="book3d__face book3d__edge book3d__edge--top" aria-hidden="true" />
          <span className="book3d__face book3d__edge book3d__edge--bottom" aria-hidden="true" />
        </span>
      </Tag>
      <span className="book3d__shadow" aria-hidden="true" />
    </div>
  );
}
