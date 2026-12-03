/**
 * Turns what we saw (response headers, cookie flags, page facts, the domain) into checks with
 * plain-English explanations, and the checks into a score and an A–F grade. Pure functions.
 */
import { checkLookalike, REASON_TEXT, registrableDomain } from "./domain";
import { findTrackers } from "./trackers";

export type Level = "pass" | "warn" | "fail" | "info";
export type Category = "connection" | "headers" | "cookies" | "page" | "privacy" | "domain";

export interface Check {
  id: string;
  category: Category;
  level: Level;
  title: string;
  detail: string;
  /** Points taken off (0 for pass/info). */
  penalty: number;
}

export interface CookieFacts {
  name: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "no_restriction" | "lax" | "strict" | "unspecified";
}

export interface FormFacts {
  action: string; // absolute URL ("" = same page)
  hasPassword: boolean;
  hasCard: boolean;
}

export interface PageFacts {
  url: string;
  /** http: resources loaded by an https: page */
  mixedActive: string[]; // scripts, iframes, stylesheets
  mixedPassive: string[]; // images, media
  forms: FormFacts[];
  /** Hosts of every script, iframe and request the page made. */
  thirdPartyHosts: string[];
  metaCsp: boolean;
}

export interface ScanInput {
  url: string;
  headers: Record<string, string> | null; // lower-case names; null if they couldn't be read
  cookies: CookieFacts[];
  page: PageFacts | null; // null on pages we can't inspect
}

export interface ScanResult {
  url: string;
  host: string;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  verdict: string;
  checks: Check[];
  trackers: string[];
  scannedAt: string;
  /** False when headers or the page couldn't be read: the grade covers only part of the site. */
  complete: boolean;
}

const pass = (id: string, category: Category, title: string, detail: string): Check => ({ id, category, level: "pass", title, detail, penalty: 0 });
const bad = (id: string, category: Category, level: "warn" | "fail", penalty: number, title: string, detail: string): Check => ({ id, category, level, title, detail, penalty });

export function connectionChecks(url: URL, headers: Record<string, string> | null): Check[] {
  const out: Check[] = [];
  if (url.protocol !== "https:") {
    out.push(bad("https", "connection", "fail", 40, "Not encrypted (HTTP)", "Anything you type here, including passwords, can be read or changed by others on the same network."));
    return out;
  }
  out.push(pass("https", "connection", "Encrypted connection (HTTPS)", "Data between you and this site is encrypted."));
  const hsts = headers?.["strict-transport-security"];
  if (!headers) return out;
  if (!hsts) out.push(bad("hsts", "connection", "warn", 8, "HTTPS not enforced (no HSTS)", "The site doesn't tell browsers to always use HTTPS, so a first visit could be downgraded to HTTP."));
  else {
    const age = Number(/max-age=(\d+)/i.exec(hsts)?.[1] ?? 0);
    out.push(age >= 15_552_000 ? pass("hsts", "connection", "HTTPS enforced (HSTS)", `Browsers must use HTTPS here for ${Math.round(age / 86400)} days.`) : bad("hsts", "connection", "warn", 3, "HSTS is short", "HTTPS is enforced for less than six months."));
  }
  return out;
}

export function headerChecks(headers: Record<string, string> | null, metaCsp = false): Check[] {
  if (!headers) return [{ id: "headers", category: "headers", level: "info", title: "Headers not checked", detail: "ShieldScope couldn't read this page's response headers.", penalty: 0 }];
  const out: Check[] = [];
  const csp = headers["content-security-policy"] ?? "";
  if (!csp && !metaCsp) out.push(bad("csp", "headers", "warn", 12, "No Content Security Policy", "Nothing limits which scripts can run, so an injected script (XSS) would run freely."));
  else if (!csp && metaCsp) out.push(bad("csp", "headers", "warn", 4, "Content Security Policy only in the page", "A policy is set in an HTML <meta> tag, which is weaker than a header and can't stop framing."));
  else {
    const scriptSrc = /(?:^|;)\s*script-src([^;]*)/i.exec(csp)?.[1] ?? /(?:^|;)\s*default-src([^;]*)/i.exec(csp)?.[1] ?? "";
    const strict = /'nonce-|'sha(256|384|512)-|'strict-dynamic'/.test(scriptSrc);
    if (!scriptSrc) out.push(bad("csp", "headers", "warn", 6, "Content Security Policy doesn't cover scripts", "The policy has no script-src or default-src, so scripts aren't limited."));
    else if (/'unsafe-inline'/.test(scriptSrc) && !strict) out.push(bad("csp", "headers", "warn", 6, "Content Security Policy allows inline scripts", "'unsafe-inline' lets injected scripts run, which defeats most of the policy."));
    else out.push(pass("csp", "headers", "Content Security Policy", "Limits which scripts can run on this page."));
  }
  const xfo = headers["x-frame-options"];
  if (xfo || /frame-ancestors/i.test(csp)) out.push(pass("frame", "headers", "Protected from clickjacking", "Other sites can't show this page in a hidden frame."));
  else out.push(bad("frame", "headers", "warn", 8, "Can be framed by other sites", "Another site could load this page invisibly and trick you into clicking (clickjacking)."));
  if ((headers["x-content-type-options"] ?? "").toLowerCase().includes("nosniff")) out.push(pass("nosniff", "headers", "File types enforced (nosniff)", "Browsers won't guess file types, which blocks some attacks."));
  else out.push(bad("nosniff", "headers", "warn", 4, "File types not enforced", "Missing X-Content-Type-Options: nosniff."));
  const rp = (headers["referrer-policy"] ?? "").toLowerCase();
  if (!rp || rp.includes("unsafe-url") || rp === "no-referrer-when-downgrade")
    out.push(bad("referrer", "headers", "warn", 3, "Full addresses shared with other sites", "When you click a link, other sites may see the full address of the page you came from."));
  else out.push(pass("referrer", "headers", "Referrer policy set", "Other sites see little or nothing about where you came from."));
  if (headers["permissions-policy"]) out.push(pass("permissions", "headers", "Browser features restricted", "The site limits features like camera, microphone or location."));
  else out.push(bad("permissions", "headers", "warn", 2, "Browser features not restricted", "No Permissions-Policy header (a small extra protection)."));
  const server = headers["server"] ?? headers["x-powered-by"];
  if (server && /\d/.test(server)) out.push(bad("server", "headers", "warn", 2, "Software version shown", `The server says "${server.slice(0, 60)}", which helps attackers look for known bugs.`));
  return out;
}

export function cookieChecks(cookies: CookieFacts[], https: boolean): Check[] {
  if (!cookies.length) return [pass("cookies", "cookies", "No cookies for this site", "Nothing is stored for this site in your browser.")];
  const out: Check[] = [];
  const insecure = https ? cookies.filter((c) => !c.secure) : [];
  const noSameSite = cookies.filter((c) => c.sameSite === "no_restriction" || c.sameSite === "unspecified");
  const scriptable = cookies.filter((c) => !c.httpOnly && /sess|auth|token|login|sid|jwt/i.test(c.name));
  if (insecure.length) out.push(bad("cookie-secure", "cookies", "warn", Math.min(8, insecure.length * 2), `${insecure.length} cookie${insecure.length > 1 ? "s" : ""} can travel unencrypted`, `Missing the Secure flag: ${insecure.slice(0, 4).map((c) => c.name).join(", ")}${insecure.length > 4 ? "…" : ""}.`));
  if (scriptable.length) out.push(bad("cookie-httponly", "cookies", "fail", Math.min(12, scriptable.length * 6), "Login cookie readable by scripts", `${scriptable.map((c) => c.name).slice(0, 3).join(", ")} looks like a login cookie but isn't HttpOnly, so an injected script could steal it.`));
  if (noSameSite.length) out.push({ id: "cookie-samesite", category: "cookies", level: "info", title: `${noSameSite.length} cookie${noSameSite.length > 1 ? "s" : ""} sent with requests from other sites`, detail: "SameSite isn't set to Lax or Strict. Fine for some uses, but it allows cross-site requests to carry them.", penalty: 0 });
  if (!out.some((c) => c.level !== "info")) out.unshift(pass("cookies", "cookies", `${cookies.length} cookie${cookies.length > 1 ? "s" : ""}, flags look right`, "Cookies are marked Secure, and login-like cookies are HttpOnly."));
  return out;
}

export function pageChecks(page: PageFacts | null, url: URL): Check[] {
  if (!page) return [{ id: "page", category: "page", level: "info", title: "Page not inspected", detail: "Browser pages and stores can't be inspected by extensions.", penalty: 0 }];
  const out: Check[] = [];
  if (page.mixedActive.length) out.push(bad("mixed", "page", "fail", 20, "Insecure scripts on a secure page", `${page.mixedActive.length} script or frame loaded over HTTP could be swapped by an attacker.`));
  else if (page.mixedPassive.length) out.push(bad("mixed", "page", "warn", 4, "Some images load over HTTP", `${page.mixedPassive.length} image or media file isn't encrypted.`));
  else if (url.protocol === "https:") out.push(pass("mixed", "page", "Everything loads securely", "No content on this page uses plain HTTP."));

  const sensitive = page.forms.filter((f) => f.hasPassword || f.hasCard);
  const insecureSend = sensitive.filter((f) => url.protocol !== "https:" || f.action.startsWith("http:"));
  const elsewhere = sensitive.filter((f) => {
    try {
      return f.action && registrableDomain(new URL(f.action).hostname) !== registrableDomain(url.hostname);
    } catch {
      return false;
    }
  });
  if (insecureSend.length) out.push(bad("form-insecure", "page", "fail", 30, "Password or card form isn't encrypted", "What you type into this form is sent without encryption. Don't enter passwords or card numbers here."));
  if (elsewhere.length) {
    const to = new URL(elsewhere[0].action).hostname;
    out.push(bad("form-elsewhere", "page", "warn", 8, "Form sends your details to another site", `A password or card form here submits to ${to}. That can be normal (a payment provider), but make sure you trust it.`));
  }
  if (sensitive.length && !insecureSend.length && !elsewhere.length) out.push(pass("forms", "page", "Login and payment forms are safe", "Sensitive forms send data encrypted to this same site."));
  return out;
}

export function privacyChecks(page: PageFacts | null, url: URL): { checks: Check[]; trackers: string[] } {
  if (!page) return { checks: [], trackers: [] };
  const own = registrableDomain(url.hostname);
  const third = [...new Set(page.thirdPartyHosts.filter((h) => registrableDomain(h) !== own))];
  const trackers = findTrackers(third);
  const checks: Check[] = [];
  if (trackers.length) checks.push(bad("trackers", "privacy", "warn", Math.min(10, trackers.length * 2), `${trackers.length} tracker${trackers.length > 1 ? "s" : ""} on this page`, trackers.join(", ")));
  else checks.push(pass("trackers", "privacy", "No known trackers", "None of the common analytics, ad or session-recording services were seen."));
  checks.push({ id: "thirdparty", category: "privacy", level: "info", title: `${third.length} other site${third.length === 1 ? "" : "s"} contacted`, detail: third.slice(0, 8).join(", ") + (third.length > 8 ? "…" : ""), penalty: 0 });
  return { checks, trackers };
}

export function domainChecks(url: URL): Check[] {
  const look = checkLookalike(url.hostname);
  if (look)
    return [
      bad("lookalike", "domain", "fail", 100, `Looks like ${look.brand}, but isn't`, `This address (${look.shown}) ${REASON_TEXT[look.reason]} ${look.brand}. It may be a phishing site: don't sign in or pay here.`),
    ];
  if (url.hostname.startsWith("xn--") || url.hostname.includes(".xn--"))
    return [{ id: "idn", category: "domain", level: "info", title: "Address uses non-Latin letters", detail: "That's normal for many languages; ShieldScope didn't find it imitating a known site.", penalty: 0 }];
  return [pass("lookalike", "domain", "Not imitating a known site", "The address doesn't look like a well-known brand's.")];
}

export function grade(score: number, checks: Check[]): ScanResult["grade"] {
  if (checks.some((c) => c.id === "lookalike" && c.level === "fail")) return "F";
  let g: ScanResult["grade"] = score >= 90 ? "A" : score >= 78 ? "B" : score >= 62 ? "C" : score >= 45 ? "D" : "F";
  // Letters compare alphabetically, so g < "C" means "better than C".
  // Any serious problem: never better than C.
  if (checks.some((c) => c.level === "fail") && g < "C") g = "C";
  // No HTTPS, or an unencrypted password form: never better than D.
  if (checks.some((c) => (c.id === "https" || c.id === "form-insecure") && c.level === "fail") && g < "D") g = "D";
  return g;
}

const VERDICT: Record<ScanResult["grade"], string> = {
  A: "Strong protection",
  B: "Good, with small gaps",
  C: "Some protections missing",
  D: "Weak protection",
  F: "Be careful here",
};

export function scan(input: ScanInput, now = new Date()): ScanResult {
  const url = new URL(input.url);
  const privacy = privacyChecks(input.page, url);
  const checks = [
    ...domainChecks(url),
    ...connectionChecks(url, input.headers),
    ...pageChecks(input.page, url),
    ...headerChecks(input.headers, input.page?.metaCsp),
    ...cookieChecks(input.cookies, url.protocol === "https:"),
    ...privacy.checks,
  ];
  const score = Math.max(0, 100 - checks.reduce((s, c) => s + c.penalty, 0));
  const g = grade(score, checks);
  const complete = input.headers !== null && input.page !== null;
  return {
    url: input.url,
    host: url.hostname,
    score,
    grade: g,
    verdict: complete || g === "F" ? VERDICT[g] : "Partial check",
    checks,
    trackers: privacy.trackers,
    scannedAt: now.toISOString(),
    complete,
  };
}
