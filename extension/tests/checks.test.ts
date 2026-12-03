import { describe, expect, it } from "vitest";
import { scan, type PageFacts } from "../src/shared/checks";
import { countInRange, sha1Hex } from "../src/shared/hibp";
import { findTrackers } from "../src/shared/trackers";
import { parseMessage } from "../src/shared/messages";

const STRONG = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "content-security-policy": "default-src 'self'; script-src 'self' 'nonce-abc'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=()",
};
const page = (o: Partial<PageFacts> = {}): PageFacts => ({ url: "", mixedActive: [], mixedPassive: [], forms: [], thirdPartyHosts: [], metaCsp: false, ...o });

describe("scan and grade", () => {
  it("gives a well-configured site an A", () => {
    const r = scan({
      url: "https://bank.example.lk/login",
      headers: STRONG,
      cookies: [{ name: "sid", secure: true, httpOnly: true, sameSite: "lax" }],
      page: page({ forms: [{ action: "https://bank.example.lk/session", hasPassword: true, hasCard: false }] }),
    });
    expect(r.grade).toBe("A");
    expect(r.score).toBe(100);
    expect(r.complete).toBe(true);
  });

  it("marks down missing headers and trackers", () => {
    const r = scan({ url: "https://shop.example.com/", headers: {}, cookies: [], page: page({ thirdPartyHosts: ["www.google-analytics.com", "connect.facebook.net", "static.hotjar.com"] }) });
    expect(r.grade).toBe("D");
    expect(r.trackers).toEqual(["Google Analytics", "Hotjar (session recording)", "Meta Pixel"]);
  });

  it("caps plain HTTP and serious problems", () => {
    expect(scan({ url: "http://old.example.org/", headers: STRONG, cookies: [], page: page() }).grade).toBe("D");
    expect(scan({ url: "https://news.example.com/", headers: STRONG, cookies: [], page: page({ mixedActive: ["http://cdn.x.com/a.js"] }) }).grade).toBe("C");
  });

  it("fails look-alike sites whatever their headers", () => {
    const r = scan({ url: "https://paypal.com.verify-account.xyz/signin", headers: STRONG, cookies: [], page: page() });
    expect(r.grade).toBe("F");
    expect(r.checks[0].title).toBe("Looks like paypal.com, but isn't");
  });

  it("says when the check was partial", () => {
    const r = scan({ url: "https://example.com/", headers: null, cookies: [], page: null });
    expect(r.complete).toBe(false);
    expect(r.verdict).toBe("Partial check");
  });

  it("flags readable login cookies and insecure password forms", () => {
    const r = scan({
      url: "http://old.example.org/login",
      headers: {},
      cookies: [{ name: "PHPSESSID", secure: false, httpOnly: false, sameSite: "unspecified" }],
      page: page({ forms: [{ action: "", hasPassword: true, hasCard: false }] }),
    });
    const ids = r.checks.filter((c) => c.level === "fail").map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(["https", "form-insecure", "cookie-httponly"]));
    expect(r.grade).toBe("F");
  });
});

describe("helpers", () => {
  it("hashes and matches breach ranges (k-anonymity)", async () => {
    expect(await sha1Hex("password")).toBe("5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8");
    expect(countInRange("0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:9659365", "1E4C9B93F3F0682250B6CF8331B7EE68FD8")).toBe(9659365);
    expect(countInRange("AAAA:3", "BBBB")).toBe(0);
  });

  it("names trackers by domain suffix", () => {
    expect(findTrackers(["region1.google-analytics.com", "cdn.example.com", "mc.yandex.ru"])).toEqual(["Google Analytics", "Yandex Metrica"]);
  });

  it("accepts only known messages", () => {
    expect(parseMessage({ type: "scan", tabId: 3 })).toEqual({ type: "scan", tabId: 3 });
    expect(parseMessage({ type: "guard", on: "yes" })).toBeNull();
    expect(parseMessage({ type: "eval", code: "x" })).toBeNull();
  });
});
