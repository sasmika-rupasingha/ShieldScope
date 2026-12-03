/**
 * Service worker. Scans the tab the user opened the popup on (activeTab gives temporary access to
 * that one site), and registers the optional "warn me on every site" script only after the user
 * turned it on and granted access. Stateless: settings and recent scans live in storage.
 */
import { scan, type CookieFacts, type PageFacts } from "../shared/checks";
import { inspectPage } from "../shared/inspect";
import { GUARD_KEY, GUARD_WANTED_KEY, RECENT_KEY, fromUs, parseMessage, type RecentScan, type Reply } from "../shared/messages";

const GUARD_ID = "shieldscope-guard";

async function readHeaders(url: string): Promise<Record<string, string> | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    // No cookies are sent: we only want the security headers the site serves to everyone.
    const res = await fetch(url, { credentials: "omit", cache: "no-store", redirect: "follow", signal: ctrl.signal });
    const out: Record<string, string> = {};
    res.headers.forEach((v, k) => (out[k.toLowerCase()] = v));
    res.body?.cancel().catch(() => undefined); // headers are enough
    return out;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function readCookies(url: string): Promise<CookieFacts[]> {
  try {
    // Only names and flags are used; cookie values are never read into the result or stored.
    const list = await chrome.cookies.getAll({ url });
    return list.map((c) => ({ name: c.name, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite as CookieFacts["sameSite"] }));
  } catch {
    return [];
  }
}

async function readPage(tabId: number): Promise<PageFacts | null> {
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: inspectPage });
    return (res?.result as PageFacts | undefined) ?? null;
  } catch {
    return null;
  }
}

async function runScan(tabId: number): Promise<Reply> {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.url || !/^https?:/.test(tab.url)) return { ok: false, error: "ShieldScope checks websites (http and https pages)." };
  const [headers, cookies, page] = await Promise.all([readHeaders(tab.url), readCookies(tab.url), readPage(tabId)]);
  const result = scan({ url: tab.url, headers, cookies, page });
  const recent = ((await chrome.storage.local.get(RECENT_KEY))[RECENT_KEY] as RecentScan[] | undefined) ?? [];
  const entry: RecentScan = { host: result.host, grade: result.grade, score: result.score, at: result.scannedAt };
  await chrome.storage.local.set({ [RECENT_KEY]: [entry, ...recent.filter((r) => r.host !== entry.host)].slice(0, 20) });
  return { ok: true, result };
}

async function setGuard(on: boolean): Promise<Reply> {
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [GUARD_ID] }).catch(() => []);
  if (registered.length) await chrome.scripting.unregisterContentScripts({ ids: [GUARD_ID] });
  if (on) {
    const allowed = await chrome.permissions.contains({ origins: ["<all_urls>"] });
    if (!allowed) return { ok: false, error: "Permission to run on all sites wasn't granted." };
    await chrome.scripting.registerContentScripts([{ id: GUARD_ID, js: ["guard.js"], matches: ["http://*/*", "https://*/*"], runAt: "document_idle", allFrames: false, persistAcrossSessions: true }]);
  }
  await chrome.storage.local.set({ [GUARD_KEY]: on });
  return { ok: true };
}

// If the user removes the permission from the browser's settings, switch the guard off too.
chrome.permissions.onRemoved.addListener((p) => {
  if (p.origins?.includes("<all_urls>")) setGuard(false).catch(() => undefined);
});

// The popup can close while Chrome shows the permission prompt; finish turning the guard on here.
chrome.permissions.onAdded.addListener(async (p) => {
  if (!p.origins?.includes("<all_urls>")) return;
  const wanted = (await chrome.storage.local.get(GUARD_WANTED_KEY))[GUARD_WANTED_KEY];
  if (wanted) setGuard(true).catch(() => undefined);
});

chrome.runtime.onMessage.addListener((raw, sender, reply: (r: Reply) => void) => {
  if (!fromUs(sender)) return false;
  const msg = parseMessage(raw);
  if (!msg) return false;
  const work = msg.type === "scan" ? runScan(msg.tabId) : setGuard(msg.on);
  work.then(reply).catch((e: Error) => reply({ ok: false, error: e.message || "Something went wrong." }));
  return true;
});
