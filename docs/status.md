# Status

_Updated 1 December 2026_

## Done

- Popup (grade, checks, password check, settings), background scan, optional guard script.
- Look-alike detection, punycode decoding, tracker list, grading, HIBP k-anonymity.
- Unit tests: 14 (domain, grading, breach range parsing, trackers, message checks).

## Test results

- 1 Dec 2026: `npm test` (Vitest 3.2) 14 of 14 passed; `npm run build` (typecheck, popup and background, guard script) made `dist/chromium` and `dist/firefox`. The built manifest is MV3 with `activeTab`, `scripting`, `cookies`, `storage`, host permission for `api.pwnedpasswords.com` only, and `<all_urls>` optional (guard).
- Not yet done: loading the built extension in Chrome and Firefox by hand.

## Planned

- Playwright e2e: load a fixture site with weak headers, check the grade in the popup.
- Explain each check with a "how to fix" link for site owners.
- Bundle IBM Plex Sans locally (currently used if installed, else system font).

## Known limits

- Headers come from a second request without cookies; a page that behaves differently for signed-in users may show other headers.
- The look-alike list covers about 45 well-known brands; others aren't checked.
- Browser pages (chrome://, store pages) can't be checked.
