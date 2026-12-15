import { useEffect, useId, useRef } from 'react';
import { CloseIcon } from './Icons';

export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  confirmVariant = 'btn-crimson',
  busy = false,
  onConfirm,
  onCancel,
}) {
  const titleId = useId();
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    cancelRef.current?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal-header">
          <h2 id={titleId} className="panel-title">
            {title}
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-outline modal-close-btn"
            aria-label="Close confirmation dialog"
            disabled={busy}
            onClick={onCancel}
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <p className="muted" style={{ margin: '0 0 1.25rem' }}>
          {message}
        </p>

        <div className="badge-row" style={{ justifyContent: 'flex-end' }}>
          <button
            ref={cancelRef}
            type="button"
            className="btn btn-sm btn-outline"
            disabled={busy}
            onClick={onCancel}
          >
            Keep Current State
          </button>
          <button
            type="button"
            className={`btn btn-sm ${confirmVariant}`}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Updating…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
