/**
 * Has this password appeared in a data breach? Uses Have I Been Pwned's k-anonymity range API:
 * only the first 5 characters of the password's SHA-1 hash are sent; the match happens here.
 * The password itself never leaves the browser and is never stored.
 */
export const HIBP_ORIGIN = "https://api.pwnedpasswords.com/*";

export async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** Parses the range response ("SUFFIX:COUNT" lines) and returns how often `suffix` was seen. */
export function countInRange(body: string, suffix: string): number {
  for (const line of body.split(/\r?\n/)) {
    const [s, n] = line.trim().split(":");
    if (s?.toUpperCase() === suffix) return Number(n) || 0;
  }
  return 0;
}

export async function pwnedCount(password: string, fetcher: typeof fetch = fetch): Promise<number> {
  const hash = await sha1Hex(password);
  const prefix = hash.slice(0, 5);
  // Add-Padding makes every response a similar size, so the prefix can't be guessed from traffic.
  const res = await fetcher(`https://api.pwnedpasswords.com/range/${prefix}`, { headers: { "Add-Padding": "true" }, cache: "no-store", credentials: "omit" });
  if (!res.ok) throw new Error(`The breach service answered ${res.status}.`);
  return countInRange(await res.text(), hash.slice(5));
}
