import { useEffect, useRef } from 'react';
import { Button } from './Button.jsx';

/** Native <dialog> – gives focus trapping, Esc to close and a backdrop for free. */
export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onCancel, busy = false }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="dialog" onCancel={onCancel} aria-labelledby="confirm-title">
      <h2 id="confirm-title">{title}</h2>
      <p>{children}</p>
      <div className="dialog__actions">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Keep it
        </Button>
        <Button variant="destructive" onClick={onConfirm} loading={busy}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
