import { useId } from 'react';

/** A labelled checkbox with an error message wired up for screen readers. */
export function Checkbox({ checked, onChange, label, error, name }) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="check-field">
      <label className="check" htmlFor={id}>
        <input
          id={id}
          name={name}
          type="checkbox"
          checked={checked}
          onChange={onChange}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={errorId}
        />
        <span>{label}</span>
      </label>
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}
