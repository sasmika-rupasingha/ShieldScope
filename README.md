# ShieldScope

**See how safe a website is before you trust it.** One click gives the site you're on an A–F grade with plain-English reasons, catches look-alike phishing addresses, warns about password forms that aren't encrypted, and checks whether a password has been in a data breach without ever sending it. Chrome, Edge and Firefox (Manifest V3).

## Features

- **Site grade A–F.** Checks HTTPS and HSTS, security headers (Content Security Policy quality, clickjacking protection, nosniff, referrer and permissions policies, version leaks), cookie flags (Secure, HttpOnly on login cookies, SameSite), mixed content, where login and payment forms send your data, and known trackers. Problems are listed most important first, each with why it matters.
- **Look-alike domain detection.** Catches swapped characters (`paypa1.com`, `rnicrosoft.com`), foreign letters that look Latin (`xn--80ak6aa92e.com` reads as "аррӏе.com"), one-letter typos (`gooogle.com`), brand names on other domains (`sampath-online.lk`) and brands used as a prefix (`paypal.com.verify-account.xyz`). Includes Sri Lankan banks and services.
- **Warn me on every site (optional).** A banner on look-alike sites and a note when you click into a password field on an unencrypted page.
- **Private password breach check.** Uses Have I Been Pwned's k-anonymity API: only the first 5 characters of the password's SHA-1 hash are sent, the comparison happens in your browser, and nothing is stored.
- **Recent checks** list, light and dark mode, keyboard accessible.

## Permissions

| Permission | Why |
|---|---|
| `activeTab`, `scripting` | Check the tab you clicked ShieldScope on, only when you click. |
| `cookies` | Read the flags (Secure, HttpOnly, SameSite) of that site's cookies. Values are never kept. |
| `storage` | Settings and your last 20 checks, in this browser only. |
| `https://api.pwnedpasswords.com/*` | The password breach check (5 characters of a hash). |
| Optional: all sites | Only if you turn on "Warn me on every site". Removed again when you turn it off. |

## Install from source (Windows, PowerShell)

Needs Node 22+.

```powershell
cd D:\01_Projects\Extensions\shieldscope\extension
npm install       # first time; afterwards: npm ci
npm test
npm run build     # dist\chromium and dist\firefox
```

- **Chrome / Edge:** `chrome://extensions`, turn on Developer mode, **Load unpacked**, choose `extension\dist\chromium`.
- **Firefox:** `about:debugging#/runtime/this-firefox`, **Load Temporary Add-on**, choose `extension\dist\firefox\manifest.json`.
- `npm run package` also writes store zips to `extension\release\`.

## How a check works

1. You click the ShieldScope button; the browser gives it access to that one tab (`activeTab`).
2. The background worker requests the page again without cookies and reads its response headers.
3. It reads the site's cookie flags and runs a small read-only script in the page that lists insecure resources, forms and the other sites the page contacted.
4. `checks.ts` turns those facts into checks and a score; any serious problem caps the grade (no HTTPS: at most D; look-alike address: F).
5. The result is shown in the popup and the grade is saved to "Recent checks".

## Privacy and security

- No account, server or analytics. Nothing about the sites you visit leaves your browser.
- The page script only reads; it never changes the page and never reads what you type.
- Messages between parts are checked (sender and shape); the guard script builds its UI with `textContent` in a closed Shadow DOM.
- Strict MV3 CSP, no remote code.

See [PRIVACY.md](PRIVACY.md).

## Project layout

```
extension/
  src/background   service worker: scan, guard registration
  src/content      guard.ts (optional banner and password-field warnings)
  src/popup        popup: grade, checks, password check, settings
  src/shared       domain.ts (look-alikes, punycode), checks.ts (grading), trackers.ts, hibp.ts, inspect.ts
  src/ui           shared UI kit (same as the web apps)
  tests            Vitest
  scripts          make-dist.mjs (per-browser manifests), make_icons.py
```
