import { useEffect } from 'react';

/**
 * Closes a popup when the user clicks or taps outside `containerRef`, or presses Escape.
 * On Escape, focus goes back to `triggerRef` so keyboard users don't lose their place.
 */
export function useDismiss({ open, onClose, containerRef, triggerRef }) {
  useEffect(() => {
    if (!open) return undefined;

    function onPointerDown(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) onClose();
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, containerRef, triggerRef]);
}
