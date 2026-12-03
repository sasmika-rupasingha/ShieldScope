import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./Icon";

interface EmptyStateProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Small decorative drawing above the title (each app passes its own). */
  art?: ReactNode;
}

export function EmptyState({ title, children, action, art }: EmptyStateProps) {
  return (
    <div className="empty">
      {art}
      <p className="empty__title">{title}</p>
      {children && <p className="empty__body">{children}</p>}
      {action}
    </div>
  );
}

export interface Toast {
  id: string;
  message: string;
  tone?: "ok" | "warn";
  action?: { label: string; onClick: () => void };
  duration?: number;
}

export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone || "ok"}`}>
          <Icon name={t.tone === "warn" ? "info" : "check"} size={18} />
          <p>{t.message}</p>
          {t.action && (
            <button
              type="button"
              className="toast__btn"
              onClick={() => {
                t.action!.onClick();
                onDismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button type="button" className="toast__x" onClick={() => onDismiss(t.id)} aria-label="Dismiss message">
            <Icon name="x" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Page-shaped loading placeholder. */
export function Skeleton({ label }: { label: string }) {
  return (
    <div className="skeleton" aria-busy="true" aria-label={label}>
      <div className="sk sk--eyebrow" />
      <div className="sk sk--h1" />
      <div className="sk sk--p" />
      <div className="sk-grid">
        <div className="sk sk--block" />
        <div className="sk sk--block" />
        <div className="sk sk--block" />
      </div>
    </div>
  );
}

interface AvatarPerson {
  name: string;
  initials?: string;
  tone?: string;
}

export function Avatar({ person, size = "md" }: { person: AvatarPerson; size?: "sm" | "md" | "lg" | "xl" }) {
  const initials =
    person.initials ||
    person.name
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("");
  return (
    <span className={`avatar avatar--${size}`} style={{ "--tone": person.tone || "var(--accent-wash)" } as CSSProperties} aria-hidden="true">
      {initials}
    </span>
  );
}
