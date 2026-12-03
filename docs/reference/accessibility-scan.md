# Automated accessibility scan

An automated scan with **axe-core 4.14.1** (rules tagged WCAG 2.0, 2.1 and 2.2 level A and AA) against the local development app, run on 2 Dec 2026 with the synthetic demo data.

| Scope | Result |
|---|---|
| Public pages (landing, how it works, sign in, forgot password, register), Arabic and English, light and dark | 0 violations |
| Signed-in app: home, health profile, timeline, documents, visits, assistant, sharing, notifications, settings. Arabic and English, light and dark (36 page and mode combinations) | 1 violation found, fixed, then 0 violations |
| axe "needs review" items | `color-contrast` on most pages: axe cannot judge text over gradients and images, so it needs a manual check |

**The one violation.** On the visits page (English, light theme) the small month text on the date tiles had a contrast of 4.42:1 and 4.35:1, under the 4.5:1 needed for small text. The cause was `opacity: 0.9` on `.hp-vx-tile small` in `frontend/src/styles/health.css`. Removing it fixed both, and the page was scanned again with 0 violations.

**Not covered:** the clinician page, dialogs and modals (add a document, readings to confirm, share with a doctor, QR code), error and empty states, and the phone layout.

An automated scan finds only part of the WCAG issues. It is not a conformance audit: it does not test keyboard use, screen readers, zoom or real users. To repeat it, start the app, load `axe.min.js` from the `axe-core` package in the page, and call `axe.run()` on each page.
