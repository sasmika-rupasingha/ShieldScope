import { describe, expect, it } from "vitest";
import { checkLookalike, decodePunycode, levenshtein, registrableDomain, skeleton } from "../src/shared/domain";

describe("domain helpers", () => {
  it("finds the registrable domain", () => {
    expect(registrableDomain("a.b.example.co.uk")).toBe("example.co.uk");
    expect(registrableDomain("courseweb.sliit.lk")).toBe("sliit.lk");
    expect(registrableDomain("x.gov.lk")).toBe("x.gov.lk");
    expect(registrableDomain("1.2.3.4")).toBe("1.2.3.4");
  });

  it("decodes punycode like the reference implementation", () => {
    expect(decodePunycode("mnchen-3ya")).toBe("münchen");
    expect(decodePunycode("80ak6aa92e")).toBe("аррӏе"); // аррӏе
  });

  it("folds look-alike characters", () => {
    expect(skeleton("paypa1")).toBe(skeleton("paypal"));
    expect(skeleton("rnicrosoft")).toBe(skeleton("microsoft"));
    expect(levenshtein("gooogle", "google")).toBe(1);
  });
});

describe("checkLookalike", () => {
  const hit = (h: string) => checkLookalike(h)?.reason ?? null;

  it("catches common phishing tricks", () => {
    expect(checkLookalike("xn--80ak6aa92e.com")).toMatchObject({ brand: "apple.com", reason: "characters", shown: "аррӏе.com" });
    expect(hit("paypa1.com")).toBe("characters");
    expect(hit("rnicrosoft.com")).toBe("characters");
    expect(hit("comb4nk.lk")).toBe("characters");
    expect(hit("gooogle.com")).toBe("typo");
    expect(hit("faceboook.com")).toBe("typo");
    expect(hit("paypal-login.com")).toBe("name");
    expect(hit("sampath-online.lk")).toBe("name");
    expect(hit("paypal.com.verify-account.xyz")).toBe("subdomain");
  });

  it("leaves real sites alone", () => {
    for (const h of ["www.paypal.com", "accounts.google.com", "googleusercontent.com", "www.combank.lk", "courseweb.sliit.lk", "news.ycombinator.com", "wikipedia.org", "bbc.co.uk", "hnbb.lk", "github.io"]) {
      expect(checkLookalike(h), h).toBeNull();
    }
  });
});
