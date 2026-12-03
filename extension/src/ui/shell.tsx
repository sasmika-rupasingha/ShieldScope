import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface NavItem<T extends string = string> {
  id: T;
  label: string;
  /** Short label for the phone tab bar. */
  short: string;
  icon: IconName;
  /** Hide from the phone tab bar (still reachable from the top bar). */
  desktopOnly?: boolean;
}

interface SidebarProps<T extends string> {
  items: NavItem<T>[];
  page: T;
  brand: ReactNode;
  tagline?: ReactNode;
}

/** Numbered left navigation (collapses to icons below 1180px, hidden on phones). */
export function Sidebar<T extends string>({ items, page, brand, tagline }: SidebarProps<T>) {
  return (
    <nav className="sidebar" aria-label="Main">
      <a href={`#${items[0].id}`} className="brand">
        {brand}
      </a>
      <ol className="nav">
        {items.map((item, i) => (
          <li key={item.id}>
            <a href={`#${item.id}`} className={`nav__link ${page === item.id ? "is-active" : ""}`} aria-current={page === item.id ? "page" : undefined}>
              <span className="nav__num" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <Icon name={item.icon} />
              <span className="nav__label">{item.label}</span>
            </a>
          </li>
        ))}
      </ol>
      {tagline && <p className="sidebar__tag">{tagline}</p>}
    </nav>
  );
}

/** Bottom tab bar on phones. */
export function MobileNav<T extends string>({ items, page }: { items: NavItem<T>[]; page: T }) {
  return (
    <nav className="mnav" aria-label="Main">
      {items
        .filter((i) => !i.desktopOnly)
        .map((item) => (
          <a key={item.id} href={`#${item.id}`} className={`mnav__link ${page === item.id ? "is-active" : ""}`} aria-current={page === item.id ? "page" : undefined}>
            <Icon name={item.icon} size={22} />
            <span>{item.short}</span>
          </a>
        ))}
    </nav>
  );
}

/** Page header: eyebrow, title, intro and an optional main action. */
export function PageHeader({ eyebrow, title, intro, introClassName = "", cta }: { eyebrow: ReactNode; title: string; intro?: ReactNode; introClassName?: string; cta?: ReactNode }) {
  return (
    <header className="phead">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="h1">{title}</h1>
      </div>
      {intro && <p className={`phead__intro ${introClassName}`.trim()}>{intro}</p>}
      {cta}
    </header>
  );
}
