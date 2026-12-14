import { useEffect } from 'react';
import '../styles/modal.css';

export default function Modal({
  isOpen,
  onClose,
  title,
  icon,
  variant = 'info',
  children,
  footer,
  closeOnBackdrop = true,
}) {
  useEffect(() => {
    if (!isOpen || !closeOnBackdrop) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnBackdrop, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = () => {
    if (closeOnBackdrop && onClose) {
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={handleBackdropClick}
      role="presentation"
    >
      <div
        className={`modal-card modal-card--${variant}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            {icon && (
              <span className="modal-icon" aria-hidden="true">
                {icon}
              </span>
            )}
            <h2 id="modal-title" className="modal-title">
              {title}
            </h2>
          </div>

          {onClose && closeOnBackdrop && (
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Cerrar ventana"
            >
              ✕
            </button>
          )}
        </div>

        <div className="modal-body">{children}</div>

        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}