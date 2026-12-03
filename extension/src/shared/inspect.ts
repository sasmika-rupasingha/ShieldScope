import type { PageFacts } from "./checks";

/**
 * Runs inside the scanned page (chrome.scripting.executeScript with `func`), so it must be
 * self-contained: no imports, no outside variables. It only reads the page and returns facts;
 * it never changes the page and never reads what you typed into fields.
 */
export function inspectPage(): PageFacts {
  const https = location.protocol === "https:";
  const abs = (u: string | null) => {
    if (!u) return "";
    try {
      return new URL(u, location.href).href;
    } catch {
      return "";
    }
  };
  const isHttp = (u: string) => u.startsWith("http:");

  const mixedActive = new Set<string>();
  const mixedPassive = new Set<string>();
  if (https) {
    document.querySelectorAll<HTMLScriptElement>("script[src]").forEach((s) => isHttp(abs(s.getAttribute("src"))) && mixedActive.add(abs(s.getAttribute("src"))));
    document.querySelectorAll<HTMLIFrameElement>("iframe[src]").forEach((f) => isHttp(abs(f.getAttribute("src"))) && mixedActive.add(abs(f.getAttribute("src"))));
    document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet][href]").forEach((l) => isHttp(abs(l.getAttribute("href"))) && mixedActive.add(abs(l.getAttribute("href"))));
    document.querySelectorAll("img[src], video[src], audio[src], source[src]").forEach((m) => isHttp(abs(m.getAttribute("src"))) && mixedPassive.add(abs(m.getAttribute("src"))));
  }

  const forms = [...document.querySelectorAll("form")].map((f) => ({
    action: f.getAttribute("action") ? abs(f.getAttribute("action")) : "",
    hasPassword: !!f.querySelector("input[type=password]"),
    hasCard: !!f.querySelector('input[autocomplete^="cc-"], input[name*="card" i], input[id*="cardnumber" i]'),
  }));
  // Password fields outside any <form> are sent by scripts; treat them as same-page forms.
  if (document.querySelector("input[type=password]:not(form input)")) forms.push({ action: "", hasPassword: true, hasCard: false });

  const hosts = new Set<string>();
  const addHost = (u: string) => {
    try {
      const h = new URL(u).hostname;
      if (h && h !== location.hostname) hosts.add(h);
    } catch {
      /* ignore */
    }
  };
  document.querySelectorAll("script[src], iframe[src], img[src], link[href]").forEach((el) => addHost(abs(el.getAttribute("src") ?? el.getAttribute("href"))));
  performance.getEntriesByType("resource").forEach((e) => addHost(e.name));

  return {
    url: location.href,
    mixedActive: [...mixedActive].slice(0, 20),
    mixedPassive: [...mixedPassive].slice(0, 20),
    forms,
    thirdPartyHosts: [...hosts].slice(0, 200),
    metaCsp: !!document.querySelector('meta[http-equiv="Content-Security-Policy" i]'),
  };
}
