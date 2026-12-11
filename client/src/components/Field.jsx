import { cloneElement, useId } from 'react';

/**
 * Wraps a single form control with a label, hint and error, and wires up the
 * accessibility attributes (htmlFor, aria-invalid, aria-describedby) automatically.
 *
 *   <Field label="Title" error={errors.title}><input className="input" name="title" /></Field>
 */
export function Field({ label, hint, error, optional = false, prefix, children, className = '' }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const control = cloneElement(children, {
    id,
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': describedBy,
  });

  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className="field__label">
        {label}
        {optional && <span className="field__optional"> (optional)</span>}
      </label>
      {prefix ? (
        // The id stays on the <input> itself so the label still names it.
        <div className="input--prefixed" style={{ '--prefix-chars': String(prefix).length }}>
          <span aria-hidden="true">{prefix}</span>
          {control}
        </div>
      ) : (
        control
      )}
      {hint && !error && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}
