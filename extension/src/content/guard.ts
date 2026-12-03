/**
 * Optional "warn me on every site" script (only registered after the user turns it on).
 * 1. Look-alike domains: a banner at the top of the page.
 * 2. Password fields on unencrypted pages, or forms that send passwords unencrypted: a note
 *    next to the field when you click into it. Field values are never read.
 * No network requests; nothing about the pages you visit is stored.
 */
import { checkLookalike, REASON_TEXT } from "../shared/domain";
import { TRUSTED_KEY } from "../shared/messages";

const CSS = `
:host { all: initial; }
.banner { position: fixed; top: 0; left: 0; right: 0; z-index: 2147483647; display: flex; gap: 12px; align-items: center; flex-wrap: wrap;
  padding: 12px 18px; background: #3a2416; color: #fff7ef; font: 15px/1.45 "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,.5); border-bottom: 3px solid #e0763a; }
.banner strong { font-weight: 700; }
.banner .grow { flex: 1; min-width: 220px; }
button { font: 600 14px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; border-radius: 8px; padding: 8px 14px; cursor: pointer; border: 1px solid #fff7ef55; background: transparent; color: inherit; }
button.primary { background: #fff7ef; color: #3a2416; border-color: #fff7ef; }
button:focus-visible { outline: 3px solid #f0b27a; outline-offset: 2px; }
.tip { position: absolute; z-index: 2147483647; max-width: 300px; padding: 10px 12px; border-radius: 10px; background: #2b3330; color: #f3f6ee;
  font: 13.5px/1.4 "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; box-shadow: 0 12px 28px -10px rgba(0,0,0,.45); border-left: 4px solid #e0763a; }
`;

function shadowHost() {
  const host = document.createElement("div");
  host.setAttribute("data-shieldscope", "");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = CSS;
  root.append(style);
  document.documentElement.append(host);
  return { host, root };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

async function lookalikeBanner() {
  const hit = checkLookalike(location.hostname);
  if (!hit) return;
  const trusted = ((await chrome.storage.local.get(TRUSTED_KEY))[TRUSTED_KEY] as string[] | undefined) ?? [];
  if (trusted.includes(location.hostname)) return;
  const { host, root } = shadowHost();
  const bar = el("div", "", "banner");
  bar.setAttribute("role", "alert");
  const msg = el("span", "", "grow");
  msg.append(el("strong", "ShieldScope: be careful. "), `This address (${hit.shown}) ${REASON_TEXT[hit.reason]} ${hit.brand}. Don't sign in or pay here.`);
  const leave = el("button", `Go to the real ${hit.brand}`, "primary");
  leave.addEventListener("click", () => location.assign(`https://${hit.brand}/`));
  const trust = el("button", "I trust this site");
  trust.addEventListener("click", async () => {
    await chrome.storage.local.set({ [TRUSTED_KEY]: [...trusted, location.hostname].slice(-200) });
    host.remove();
  });
  bar.append(msg, leave, trust);
  root.append(bar);
  leave.focus();
}

function passwordWatch() {
  let shown: HTMLElement | null = null;
  const unsafe = (input: HTMLInputElement) => {
    if (location.protocol === "http:") return "This page isn't encrypted. Anyone on your network could see this password.";
    const action = input.form?.getAttribute("action");
    if (action) {
      try {
        if (new URL(action, location.href).protocol === "http:") return "This form sends your password without encryption.";
      } catch {
        /* ignore */
      }
    }
    return null;
  };
  document.addEventListener(
    "focusin",
    (e) => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement) || t.type !== "password") return;
      const warning = unsafe(t);
      if (!warning || shown) return;
      const { host, root } = shadowHost();
      const tip = el("div", `ShieldScope: ${warning}`, "tip");
      tip.setAttribute("role", "alert");
      const r = t.getBoundingClientRect();
      tip.style.top = `${window.scrollY + r.bottom + 8}px`;
      tip.style.left = `${window.scrollX + r.left}px`;
      root.append(tip);
      shown = host;
      t.addEventListener(
        "blur",
        () => {
          host.remove();
          shown = null;
        },
        { once: true },
      );
    },
    true,
  );
}

if (!(window as unknown as { __shieldscope?: boolean }).__shieldscope) {
  (window as unknown as { __shieldscope?: boolean }).__shieldscope = true;
  lookalikeBanner().catch(() => undefined);
  passwordWatch();
}
