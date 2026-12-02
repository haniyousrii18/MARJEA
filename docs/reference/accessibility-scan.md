# Automated accessibility scan

An automated scan with **axe-core 4.14.1** (rules tagged WCAG 2.0, 2.1 and 2.2 level A and AA) against the local development app, run on 2 Dec 2026.

| Scope | Result |
|---|---|
| Public pages (landing, how it works, sign in, forgot password, register), Arabic, light and dark | 0 violations |
| Public pages, English | 0 violations (landing, how it works, sign in, forgot password) |
| axe "needs review" items | `color-contrast` on the landing and how-it-works pages: axe cannot judge text over gradients and images, so it needs a manual check |

**Not covered:** the signed-in app (home, profile, timeline, documents, visits, assistant, sharing, settings) and the clinician page. The demo account was not available in the local database during the scan, and re-seeding would wipe it.

An automated scan finds only a part of the WCAG issues. It is not a conformance audit: it does not test keyboard use, screen readers, zoom or real users. To repeat it, start the app, load `axe.min.js` from the `axe-core` package in the page, and call `axe.run()` on each page.
