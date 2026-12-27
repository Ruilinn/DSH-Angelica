import { useEffect, type ReactNode } from 'react';

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="angelica-empty">
      <div className="angelica-empty-mark" aria-hidden="true" />
      <h2>{title}</h2>
      {children ? <div className="angelica-empty-body">{children}</div> : null}
    </div>
  );
}

interface ModalProps {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testId?: string;
  className?: string;
  actions?: ReactNode;
}

export function Modal({
  title,
  eyebrow,
  onClose,
  children,
  footer,
  testId,
  className,
  actions,
}: ModalProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="ag-modal-backdrop"
      data-testid={testId}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={className ? `ag-modal ${className}` : 'ag-modal'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="ag-modal-header">
          <div>
            {eyebrow ? <span className="ag-module-eyebrow">{eyebrow}</span> : null}
            <h2 className="ag-modal-title">{title}</h2>
          </div>
          <div className="ag-modal-header-actions">
            {actions}
            <button type="button" className="ag-modal-close" aria-label="关闭" onClick={onClose}>
              ×
            </button>
          </div>
        </header>
        <div className="ag-modal-body">{children}</div>
        {footer ? <footer className="ag-modal-footer">{footer}</footer> : null}
      </section>
    </div>
  );
}
