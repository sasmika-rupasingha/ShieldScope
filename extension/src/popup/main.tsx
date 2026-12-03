import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import "../styles/tokens.css";
import "../ui/styles/kit.css";
import "../styles/shieldscope.css";
import { Icon, Switch, type IconName } from "../ui";
import type { Category, Check, Level, ScanResult } from "../shared/checks";
import { GUARD_KEY, GUARD_WANTED_KEY, RECENT_KEY, send, type RecentScan } from "../shared/messages";
import { pwnedCount } from "../shared/hibp";

type Tab = "site" | "password" | "settings";

const CATEGORY: Record<Category, string> = {
  domain: "Address",
  connection: "Connection",
  page: "This page",
  headers: "Security headers",
  cookies: "Cookies",
  privacy: "Privacy",
};

const LEVEL_ICON: Record<Level, IconName> = { pass: "check", warn: "info", fail: "x", info: "info" };

/** The grade inside a shield, coloured by grade. */
function GradeShield({ grade, complete }: { grade: ScanResult["grade"]; complete: boolean }) {
  return (
    <svg className={`shield shield--${grade}`} viewBox="0 0 80 92" role="img" aria-label={`Grade ${grade}${complete ? "" : " (partial check)"}`}>
      <path d="M40 4 72 15v26c0 22-14 39-32 47C22 80 8 63 8 41V15z" />
      <text x="40" y="58" textAnchor="middle">
        {grade}
      </text>
    </svg>
  );
}

function CheckRow({ c }: { c: Check }) {
  return (
    <li className={`chk chk--${c.level}`}>
      <span className="chk__icon">
        <Icon name={LEVEL_ICON[c.level]} size={14} />
      </span>
      <div>
        <strong>{c.title}</strong>
        <p>{c.detail}</p>
      </div>
    </li>
  );
}

function SiteTab() {
  const [state, setState] = useState<{ loading: boolean; result?: ScanResult; error?: string }>({ loading: true });

  const run = async () => {
    setState({ loading: true });
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return setState({ loading: false, error: "No tab to check." });
    const r = await send({ type: "scan", tabId: tab.id }).catch((e: Error) => ({ ok: false as const, error: e.message }));
    setState(r.ok ? { loading: false, result: r.result } : { loading: false, error: r.error });
  };

  useEffect(() => {
    run();
  }, []);

  if (state.loading)
    return (
      <div className="scanning" aria-busy="true">
        <span className="spinner" aria-hidden="true" /> Checking this site…
      </div>
    );
  if (state.error || !state.result)
    return (
      <div className="callout">
        <Icon name="info" size={18} /> {state.error ?? "Couldn't check this page."}
      </div>
    );

  const r = state.result;
  const issues = r.checks.filter((c) => c.level === "fail" || c.level === "warn").sort((a, b) => b.penalty - a.penalty);
  const groups = (Object.keys(CATEGORY) as Category[]).map((cat) => [cat, r.checks.filter((c) => c.category === cat)] as const).filter(([, list]) => list.length);

  return (
    <div className="site">
      <section className={`gradecard gradecard--${r.grade}`} aria-live="polite">
        <GradeShield grade={r.grade} complete={r.complete} />
        <div>
          <p className="gradecard__host">{r.host}</p>
          <p className="gradecard__verdict">{r.verdict}</p>
          <p className="muted small">
            Score {r.score}/100 · {issues.length ? `${issues.length} thing${issues.length === 1 ? "" : "s"} to know` : "nothing to fix"}
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label="Check again" onClick={run}>
          <Icon name="undo" />
        </button>
      </section>
      {!r.complete && (
        <p className="callout small">
          <Icon name="info" size={16} /> Part of this site couldn't be read, so the grade only covers what was checked.
        </p>
      )}

      {issues.length > 0 && (
        <section aria-labelledby="fix-h">
          <h2 id="fix-h" className="eyebrow">
            Most important first
          </h2>
          <ul className="chklist">
            {issues.slice(0, 4).map((c) => (
              <CheckRow key={c.id} c={c} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="all-h">
        <h2 id="all-h" className="eyebrow">
          All checks
        </h2>
        {groups.map(([cat, list]) => {
          const worst = list.some((c) => c.level === "fail") ? "fail" : list.some((c) => c.level === "warn") ? "warn" : "pass";
          return (
            <details key={cat} className={`cat cat--${worst}`}>
              <summary>
                <span className="cat__dot" aria-hidden="true" />
                {CATEGORY[cat]}
                <span className="muted small">
                  {list.filter((c) => c.level === "pass").length}/{list.filter((c) => c.level !== "info").length || list.length} ok
                </span>
              </summary>
              <ul className="chklist">
                {list.map((c) => (
                  <CheckRow key={c.id} c={c} />
                ))}
              </ul>
            </details>
          );
        })}
      </section>
    </div>
  );
}

function PasswordTab() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ count?: number; error?: string } | null>(null);

  const check = async (e: FormEvent) => {
    e.preventDefault();
    if (!pw) return;
    setBusy(true);
    setResult(null);
    try {
      setResult({ count: await pwnedCount(pw) });
    } catch (err) {
      setResult({ error: (err as Error).message });
    } finally {
      setPw(""); // never kept
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <p>Has a password shown up in a data breach? Attackers try those first.</p>
      <form className="pwform" onSubmit={check}>
        <label htmlFor="pw" className="field__label">
          Password to check
        </label>
        <div className="toolbar">
          <input id="pw" type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} />
          <button type="submit" className="btn btn--primary" disabled={!pw || busy}>
            {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="search" size={18} />} Check
          </button>
        </div>
      </form>
      {result && (
        <div className={`pwresult ${result.error ? "" : result.count ? "is-bad" : "is-good"}`} role="status">
          {result.error ? (
            result.error
          ) : result.count ? (
            <>
              <strong>Found {result.count.toLocaleString()} times in breaches.</strong> Don't use it anywhere. Change it where you do.
            </>
          ) : (
            <>
              <strong>Not found in known breaches.</strong> Still use a different password for every site.
            </>
          )}
        </div>
      )}
      <p className="muted small">
        <Icon name="shieldCheck" size={14} /> Your password never leaves this browser. ShieldScope sends only the first 5 characters of its SHA-1 hash to Have I Been Pwned and compares the
        rest here (k-anonymity). Nothing is stored.
      </p>
    </div>
  );
}

function SettingsTab() {
  const [guard, setGuard] = useState(false);
  const [recent, setRecent] = useState<RecentScan[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    chrome.storage.local.get([GUARD_KEY, RECENT_KEY]).then((s) => {
      setGuard(!!s[GUARD_KEY]);
      setRecent((s[RECENT_KEY] as RecentScan[] | undefined) ?? []);
    });
  }, []);

  const toggle = async (on: boolean) => {
    setMsg("");
    if (on) {
      // Chrome may close the popup while it asks; the background then finishes the job (see onAdded).
      await chrome.storage.local.set({ [GUARD_WANTED_KEY]: true });
      const ok = await chrome.permissions.request({ origins: ["<all_urls>"] });
      if (!ok) {
        await chrome.storage.local.set({ [GUARD_WANTED_KEY]: false });
        return setMsg("Without access to all sites, ShieldScope can only check a site when you open it.");
      }
    } else await chrome.storage.local.set({ [GUARD_WANTED_KEY]: false });
    const r = await send({ type: "guard", on });
    if (!r.ok) return setMsg(r.error);
    setGuard(on);
    if (!on) chrome.permissions.remove({ origins: ["<all_urls>"] }).catch(() => undefined);
  };

  return (
    <div className="stack">
      <div className="setline">
        <div>
          <strong>Warn me on every site</strong>
          <p className="muted small">A banner on look-alike sites and a note on password fields that aren't encrypted. Needs access to all sites; checks run in your browser and nothing is sent.</p>
        </div>
        <Switch checked={guard} onChange={toggle} label="Warn me on every site" />
      </div>
      {msg && (
        <p className="callout small" role="alert">
          <Icon name="info" size={16} /> {msg}
        </p>
      )}
      <hr className="rule" />
      <h2 className="eyebrow">Recent checks</h2>
      {recent.length === 0 ? (
        <p className="muted small">Sites you check appear here.</p>
      ) : (
        <ul className="recent">
          {recent.map((r) => (
            <li key={r.host}>
              <span className={`mini mini--${r.grade}`}>{r.grade}</span>
              <span className="recent__host">{r.host}</span>
              <span className="muted small">{new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">No account, no server, no analytics. Recent checks stay in this browser.</p>
    </div>
  );
}

function Popup() {
  const [tab, setTab] = useState<Tab>("site");
  return (
    <main className="pop">
      <header className="pop__head">
        <img src="icons/icon-48.png" width={28} height={28} alt="" />
        <strong>ShieldScope</strong>
      </header>
      <nav className="pop__tabs" aria-label="ShieldScope">
        {(
          [
            ["site", "This site", "shieldCheck"],
            ["password", "Password check", "search"],
            ["settings", "Settings", "sliders"],
          ] as const
        ).map(([id, label, icon]) => (
          <button key={id} type="button" className={`pop__tab ${tab === id ? "is-on" : ""}`} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}>
            <Icon name={icon} size={16} />
            {label}
          </button>
        ))}
      </nav>
      <section className="pop__body">{tab === "site" ? <SiteTab /> : tab === "password" ? <PasswordTab /> : <SettingsTab />}</section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
