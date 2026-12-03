import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { useFocusTrap } from "./hooks";

interface PanelProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Side panel used for forms and the notification center. */
export function Panel({ open, onClose, eyebrow, title, children, footer }: PanelProps) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  useFocusTrap(open, onClose, ref);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="panel" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} tabIndex={-1}>
        <header className="panel__head">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id={titleId} className="panel__title">
              {title}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close panel">
            <Icon name="x" />
          </button>
        </header>
        <div className="panel__body">{children}</div>
        {footer && <footer className="panel__foot">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  tone?: "default" | "danger";
}

/** Centred confirmation dialog. */
export function Dialog({ open, onClose, title, children, actions, tone = "default" }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(open, onClose, ref);
  if (!open) return null;
  return createPortal(
    <div className="overlay overlay--center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog dialog--${tone}`} role="alertdialog" aria-modal="true" aria-labelledby={titleId} ref={ref} tabIndex={-1}>
        <h2 id={titleId} className="dialog__title">
          {title}
        </h2>
        <div className="dialog__body">{children}</div>
        <div className="dialog__actions">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmRequest {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

/** Renders the pending confirmation, if any. */
export function ConfirmHost({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  if (!request) return null;
  return (
    <Dialog
      open
      onClose={onClose}
      title={request.title}
      tone={request.danger ? "danger" : "default"}
      actions={
        <>
          <button type="button" className="btn btn--text" onClick={onClose} data-autofocus>
            {request.cancelLabel || "Keep it"}
          </button>
          <button
            type="button"
            className={`btn ${request.danger ? "btn--danger-solid" : "btn--primary"}`}
            onClick={() => {
              request.onConfirm();
              onClose();
            }}
          >
            {request.confirmLabel}
          </button>
        </>
      }
    >
      <p>{request.body}</p>
    </Dialog>
  );
}
