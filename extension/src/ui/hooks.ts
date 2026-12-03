import { useEffect, useRef, useState, type RefObject } from "react";

/** Current time, refreshed every `intervalMs` (default 30 s). */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Tiny hash router: "#medication" -> "medication". Unknown hashes fall back to the first id. */
export function useHashRoute<T extends string>(ids: readonly T[]): [T, (id: T) => void] {
  const read = () => {
    const h = window.location.hash.slice(1) as T;
    return ids.includes(h) ? h : ids[0];
  };
  const [page, setPage] = useState<T>(read);
  useEffect(() => {
    const onHash = () => {
      setPage(read());
      window.scrollTo({ top: 0 });
      document.getElementById("main-content")?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return [page, (id: T) => { if (id !== page) window.location.hash = id; }];
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

/**
 * Modal behaviour: focus the first field (or [data-autofocus]), keep Tab inside,
 * close on Escape, lock page scroll, and give focus back when closed.
 */
export function useFocusTrap(open: boolean, onClose: () => void, ref: RefObject<HTMLElement | null>) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>("[data-autofocus]") || el?.querySelector<HTMLElement>("input,select,textarea") || el;
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key === "Tab" && el) {
        const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (!items.length) return;
        const a = items[0];
        const z = items[items.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("is-locked");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("is-locked");
      before?.focus?.();
    };
  }, [open, ref]);
}
