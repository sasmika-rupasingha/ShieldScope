/**
 * Look-alike domain detection: is this site pretending to be a well-known one?
 * Catches swapped characters (paypa1.com), foreign letters that look Latin (written as xn--…
 * in the address), one-letter typos (gooogle.com), brand names bolted onto other domains
 * (paypal-login.com) and brands used as a subdomain (paypal.com.verify-account.xyz).
 */

/** Well-known sites people get phished for, worldwide and in Sri Lanka. */
export const BRANDS = [
  "google.com", "gmail.com", "youtube.com", "facebook.com", "instagram.com", "whatsapp.com", "messenger.com",
  "microsoft.com", "live.com", "outlook.com", "office.com", "apple.com", "icloud.com", "amazon.com", "paypal.com",
  "netflix.com", "linkedin.com", "twitter.com", "github.com", "dropbox.com", "binance.com", "coinbase.com",
  "chase.com", "wellsfargo.com", "bankofamerica.com", "hsbc.com", "ebay.com", "aliexpress.com", "steampowered.com",
  "daraz.lk", "combank.lk", "sampath.lk", "hnb.lk", "boc.lk", "peoplesbank.lk", "ndbbank.com", "seylan.lk",
  "nsb.lk", "dialog.lk", "mobitel.lk", "slt.lk", "sliit.lk", "payhere.lk",
];

/** Real domains owned by those brands that contain the brand's name. */
const ALLOWED = new Set([
  "googleusercontent.com", "googleapis.com", "googlevideo.com", "googletagmanager.com", "google-analytics.com",
  "googlesyndication.com", "microsoftonline.com", "amazonaws.com", "amazon-adsystem.com", "paypalobjects.com",
  "githubusercontent.com", "githubassets.com", "netflixtechblog.com", "linkedinlearning.com", "ebaystatic.com",
  "youtube-nocookie.com", "facebookblueprint.com", "instagramforbusiness.com",
]);

/** Two-part public suffixes (enough for the brands above and common phishing hosts). */
const MULTI_SUFFIX = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "com.au", "net.au", "co.nz", "co.in", "com.sg", "com.my", "co.jp", "com.br",
  "com.lk", "org.lk", "edu.lk", "gov.lk", "ac.lk", "net.lk", "sch.lk", "web.lk",
]);

export function registrableDomain(host: string): string {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":")) return h; // IP address
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  const last2 = parts.slice(-2).join(".");
  return MULTI_SUFFIX.has(last2) ? parts.slice(-3).join(".") : last2;
}

// ---------- punycode (RFC 3492, decoding only) ----------

const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;

function adapt(delta: number, num: number, first: boolean) {
  delta = first ? Math.floor(delta / DAMP) : delta >> 1;
  delta += Math.floor(delta / num);
  let k = 0;
  while (delta > ((BASE - TMIN) * TMAX) >> 1) {
    delta = Math.floor(delta / (BASE - TMIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - TMIN + 1) * delta) / (delta + SKEW));
}

function digitOf(c: number) {
  if (c >= 48 && c <= 57) return c - 22; // 0-9 -> 26-35
  if (c >= 65 && c <= 90) return c - 65; // A-Z
  if (c >= 97 && c <= 122) return c - 97; // a-z
  return BASE;
}

export function decodePunycode(input: string): string {
  const out: number[] = [];
  const basic = input.lastIndexOf("-");
  for (let j = 0; j < Math.max(0, basic); j++) out.push(input.charCodeAt(j));
  let n = 128;
  let i = 0;
  let bias = 72;
  let idx = basic > 0 ? basic + 1 : 0;
  while (idx < input.length) {
    const oldi = i;
    let w = 1;
    for (let k = BASE; ; k += BASE) {
      if (idx >= input.length) throw new Error("bad punycode");
      const digit = digitOf(input.charCodeAt(idx++));
      if (digit >= BASE) throw new Error("bad punycode");
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
    }
    const len = out.length + 1;
    bias = adapt(i - oldi, len, oldi === 0);
    n += Math.floor(i / len);
    i %= len;
    out.splice(i, 0, n);
    i++;
  }
  return String.fromCodePoint(...out);
}

/** "xn--pypal-4ve.com" -> "pаypal.com" (with a Cyrillic а). Labels that don't decode are kept. */
export function toUnicode(host: string): string {
  return host
    .split(".")
    .map((l) => {
      if (!l.startsWith("xn--")) return l;
      try {
        return decodePunycode(l.slice(4));
      } catch {
        return l;
      }
    })
    .join(".");
}

// ---------- similarity ----------

const CONFUSABLE: Record<string, string> = {
  "0": "o", "1": "l", i: "l", "5": "s", "3": "e", "4": "a", "7": "t", "8": "b", "9": "g",
  // Cyrillic and Greek letters that look Latin
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "l", "ј": "j", "ѕ": "s", "ԁ": "d", "һ": "h", "ӏ": "l",
  "α": "a", "ο": "o", "ρ": "p", "ν": "v", "τ": "t", "ι": "l", "κ": "k",
};

/** What a label "looks like": confusable characters folded, rn->m, vv->w, accents removed. */
export function skeleton(label: string): string {
  const folded = [...label.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()].map((c) => CONFUSABLE[c] ?? c).join("");
  return folded.replace(/rn/g, "m").replace(/vv/g, "w");
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

export interface Lookalike {
  brand: string;
  reason: "characters" | "typo" | "name" | "subdomain";
  /** The address as it really reads (xn-- labels decoded). */
  shown: string;
}

const firstLabel = (domain: string) => domain.split(".")[0];
const RISKY_WORDS = /login|signin|secure|verify|account|update|support|wallet|bank|pay|confirm|unlock|recover/;

export function checkLookalike(rawHost: string, brands: string[] = BRANDS): Lookalike | null {
  const shown = toUnicode(rawHost.toLowerCase().replace(/\.$/, ""));
  const domain = registrableDomain(shown);
  if (brands.includes(domain) || ALLOWED.has(domain)) return null;
  const label = firstLabel(domain);
  const sk = skeleton(label);

  // paypal.com.account-check.xyz
  for (const brand of brands) {
    if (shown.startsWith(`${brand}.`) || shown.includes(`.${brand}.`)) return { brand, reason: "subdomain", shown };
  }
  // pаypal.com (Cyrillic а), paypa1.com, rnicrosoft.com
  for (const brand of brands) {
    const b = firstLabel(brand);
    if (label !== b && sk === skeleton(b)) return { brand, reason: "characters", shown };
  }
  for (const brand of brands) {
    const b = firstLabel(brand);
    if (b.length < 5) continue; // short names (hnb, boc, slt) collide with too many real sites
    // gooogle.com, faceboook.com
    if (Math.abs(sk.length - b.length) <= 1 && levenshtein(sk, skeleton(b)) === 1) return { brand, reason: "typo", shown };
    // paypal-login.com, secure-paypal.net, paypalverify.com
    const parts = label.split(/[-_]/);
    if (label !== b && (parts.includes(b) || (label.includes(b) && RISKY_WORDS.test(label)))) return { brand, reason: "name", shown };
  }
  return null;
}

export const REASON_TEXT: Record<Lookalike["reason"], string> = {
  characters: "uses look-alike characters to imitate",
  typo: "is one letter away from",
  name: "uses the name of",
  subdomain: "puts this name at the front to imitate",
};
