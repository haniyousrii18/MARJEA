<div align="center">

<img src="frontend/public/logo-mark.svg" alt="Marjea Logo" width="96" height="96" />

# Marjea | مرجع
### A patient-owned health history and visit-preparation app
**سجلك الصحي منظَّم، وزيارتك جاهزة**

[![CI](https://github.com/haniyousrii18/MARJEA/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/haniyousrii18/MARJEA/actions/workflows/ci.yml)
[![CodeQL](https://github.com/haniyousrii18/MARJEA/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/haniyousrii18/MARJEA/actions/workflows/codeql.yml)
[![License: All rights reserved](https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey.svg)](LICENSE)
<br />
[![TypeScript](https://img.shields.io/badge/TypeScript-7-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-green.svg)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-336791.svg)](https://www.postgresql.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)

*Academic graduation prototype. 100% synthetic demo data. Arabic (RTL) first, English (LTR) fully supported.*

[Quick start](#3-quick-start) · [Documentation](docs/README.md) · [Screens](docs/design/screens/) · [Security](SECURITY.md)

</div>

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/design/screens/English/06%20Home%20-%20EN%20(light).png" alt="Patient home screen" /><br /><sub>Patient home</sub></td>
    <td width="50%" align="center"><img src="docs/design/screens/Arabic/15%20Visit%20preparation%20-%20AR%20(light).png" alt="Visit preparation screen in Arabic" /><br /><sub>Visit preparation (Arabic, RTL)</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/design/screens/English/19%20Share%20QR%20-%20EN%20(light).png" alt="Temporary QR share link" /><br /><sub>Temporary, revocable QR link</sub></td>
    <td width="50%" align="center"><img src="docs/design/screens/English/23%20Clinician%20view%20-%20EN%20(light).png" alt="Read-only clinician view" /><br /><sub>Read-only clinician view</sub></td>
  </tr>
</table>

---

## 1. What Marjea is

Marjea helps a patient organize their medical history, explain their symptoms clearly in a consultation, and share **only what they choose** with any doctor, clinic or hospital.

The core loop:

1. The patient records conditions, medications, allergies, procedures, measurements, visits, symptoms and medical documents.
2. Everything appears on one chronological timeline, each item with its date, source and review state.
3. An optional text-and-voice **assistant** searches the patient's own record, drafts symptom entries and helps prepare a visit summary. It is not a doctor and never diagnoses, prescribes or changes a dose.
4. The patient edits and **approves** a visit summary.
5. The patient creates a **temporary, revocable QR link**. The clinician opens a mobile-friendly, read-only page showing only what was approved, with no account and no app.

Principles: the patient decides; nothing is saved or shared without their confirmation; AI output is a suggestion until the patient confirms it; "not recorded" never reads as "absent"; Arabic and English ship together.

### What is implemented

| Area | Status |
|---|---|
| Public landing, workflow page and login (patient-first copy, AR/EN) | Implemented |
| Accounts: sign-up, email confirmation, password reset | Implemented; real email needs an SMTP server |
| Arabic / English translation of typed text (local glossary and local models, no AI) | Implemented; machine translation needs the models installed once |
| Today screen, health profile (6 entry kinds), symptoms with edit/delete/undo, timeline | Implemented |
| Record search in Arabic and English, tolerant of spelling variants and small typos (no AI) | Implemented |
| Document vault: upload or photo capture, type/date/provider, search and filter, links to symptoms/entries, original always downloadable, trash and restore | Implemented |
| AI reading of a document into *suggestions* the patient confirms or dismisses | Code complete, **off until a provider key is set**; never run against a live provider |
| Visit summary: built from the record by code, every item has a source, editable, approvable | Implemented |
| Optional AI wording for the summary overview | Code complete, needs a provider |
| Assistant (chat, citations, drafted symptom the patient reviews, navigation) with server-side safety rules | Code complete, **needs a provider key**; record search, guided symptom capture and the emergency check work without one |
| Voice input (browser speech recognition, editable transcript, check of numbers/dates) | Implemented where the browser supports it |
| QR sharing: opaque hashed token, expiry, instant revoke, access history, frozen snapshot, print/PDF | Implemented |
| Settings (profile with a name change once every 30 days, contact, privacy and assistant switch, password, language/theme), in-app notifications, installable PWA | Implemented |
| Push notifications, email or push reminders, server-side transcription, clinical review of safety wording, external identity provider | **Not implemented** |

The earlier multi-center clinic platform (doctor, reception, manager, coordinator, admin and caregiver workspaces) was removed. Its tables from migrations 001-004 remain in the schema but are unused. Design and rules of the new layer: [docs/features/patient-record.md](docs/features/patient-record.md).

---

## 2. Technology

- **Frontend:** React 19, Vite 8, TypeScript, plain CSS with design tokens ([DESIGN.md](DESIGN.md)), installable PWA (`vite-plugin-pwa`), `qrcode` for the QR image.
- **Backend:** Node.js, Express 5, TypeScript, `pg`. Email and password with a JWT behind a replaceable `IAuthProvider`.
- **Database:** PostgreSQL 16+, plain SQL migrations `database/migrations/001-008` (rollbacks for 002-008).
- **Email:** SMTP through `nodemailer`; optional, development prints the links ([accounts](docs/features/accounts.md)).
- **Translation:** local glossary and local machine-translation models, no AI service ([translation](docs/features/translation.md)).
- **AI:** provider-agnostic boundary (`backend/src/services/ai`): Google Gemini (HTTPS) or Anthropic (`@anthropic-ai/sdk`). Off by default.
- **Files:** protected local storage outside the web root (`storage/protected/`), served only through authorized routes.
- **Tests:** Vitest and Supertest (against a real PostgreSQL), Vitest for the frontend.

```text
backend/    Express API, services, migrations runner, seeds script, tests
frontend/   React app (public site in src/pages, signed-in app in src/app, health screens in src/app/health)
database/   migrations/ (001-008, rollbacks in migrations/rollback/), seeds/
docs/       guides/, reference/, features/, diagrams/, product/ (PRD, requirements), design/ (screens, wireframes, mockups), academic/ (book, presentation)
```

---

## 3. Quick start

Full guide with Git rules: **[docs/guides/team-guide.md](docs/guides/team-guide.md)**. Requirements: Node.js 22.12+, npm 10+, PostgreSQL 16+, Git.

```bash
git clone https://github.com/haniyousrii18/MARJEA.git
cd MARJEA
npm install
cp .env.example .env             # set DB_PASSWORD (and DB_* if different)
# once, in psql:  CREATE DATABASE marjea_dev;
npm --prefix backend run migrate # tables (001-008)
npm --prefix backend run seed    # small synthetic demo (empties every table first)
npm run dev                      # API on :5000, app on :3000
```

Open <http://localhost:3000>. Demo patient (synthetic, local use only): `patient@marjea.health` / `Password123!`. Only patient accounts can sign in (`PATIENT_ONLY_MODE`).

The project was called Naseej before it was renamed Marjea. If your local `.env` still says `DB_NAME=naseej_dev`, it keeps working; new setups use `marjea_dev` and the demo email `patient@marjea.health`. Details: [PRODUCT.md](PRODUCT.md).

---

## 4. Optional: AI (assistant and document reading)

Off by default; the app says so instead of simulating answers. To enable, set in `.env` (never commit a key):

```ini
AI_PROVIDER=gemini          # or anthropic
GEMINI_API_KEY=your-key     # or ANTHROPIC_API_KEY
# AI_MODEL=                 # empty = provider default
AI_CHAT_TIMEOUT_MS=25000
ASSISTANT_MAX_PER_HOUR=40
```

Before enabling: record text and files go to the provider's API, so use **synthetic data only** unless your data-protection policy allows an external processor (Google's free tier may use content to improve its products). The patient must also switch the assistant on in Settings, and confirm each file before it is read. Document readings stay unconfirmed suggestions until the patient confirms them. The emergency and refusal wording in `backend/src/services/health/safety.ts` is **not clinically reviewed**. Other settings: `SHARE_MAX_HOURS`, `TRUST_PROXY`, `AI_TIMEOUT_MS` (document reading), `DB_SSL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REMEMBER_EXPIRES_IN`, `STORAGE_DIR` (see `.env.example`; set a long random `JWT_SECRET` outside local use). Account email uses `SMTP_*`, `MAIL_FROM` and `APP_URL`; translation uses `TRANSLATION_PROVIDER=local` and, once, `npm --prefix backend run translate:models`.

---

## 5. Automated tests

```bash
npm --prefix backend run test:unit  # no database, no network
npm --prefix backend run test       # all, against the database in .env
npm --prefix frontend run test
```

The backend API tests change the database and are meant for a **fresh** one (CI starts each run on a new database). `seed` empties every table and loads the same small demo each time (this **destroys data**; it refuses to run with `NODE_ENV=production` unless `SEED_FORCE=true`), so a local dev database is ready for a new run with:

```bash
npm --prefix backend run seed
```

The demo is one patient with two or three examples per page: 2 conditions, 2 medications, 2 allergies, 1 procedure, 1 measurement, 2 visits, 3 symptoms, 3 documents (two AI readings waiting for confirmation), 2 visit summaries (one approved and shared, one draft), 1 active share and 2 notifications. The demo holds nothing from a clinic. The API tests create their own center, staff accounts and center-recorded visits (`backend/tests/setup.ts`) to prove that staff cannot use the patient API and that the portal never shows a draft.

Set `AI_PROVIDER=` (empty) when testing so no real provider is called. Coverage: ownership and IDOR checks, entries/symptoms/vault, suggestions needing confirmation, visit summary, share create/open/expire/revoke and document grants, assistant safety answers, audit content, plus unit tests of safety rules, validation, tokens, rate limiting and reply shaping. Details: [docs/guides/test-plan.md](docs/guides/test-plan.md).

---

## 6. Backup and recovery

Scope: the PostgreSQL database and `storage/protected/`.

```bash
pg_dump -U postgres -h 127.0.0.1 -p 5432 -d marjea_dev -F c -b -v -f ./backups/marjea_backup.dump
tar -czvf ./backups/marjea_storage.tar.gz storage/protected/
```

Restore into a fresh database with `pg_restore` and unpack the archive, then check that records and files open. A backup file is not proof of recovery.

---

## 7. Documentation index

- [docs/features/patient-record.md](docs/features/patient-record.md): the patient layer, rules enforced, configuration, limits.
- [docs/reference/architecture.md](docs/reference/architecture.md), [docs/reference/api-spec.md](docs/reference/api-spec.md), [docs/reference/database-erd.md](docs/reference/database-erd.md).
- [docs/README.md](docs/README.md): index of the whole documentation folder.
- [docs/diagrams/](docs/diagrams/README.md): system analysis diagrams (context, DFD levels 0-2, activity, flowchart, use case, sequence, state, class, ERD and mapping).
- [docs/guides/test-plan.md](docs/guides/test-plan.md), [docs/guides/user-guide.md](docs/guides/user-guide.md), [docs/guides/team-guide.md](docs/guides/team-guide.md).
- [DESIGN.md](DESIGN.md), [PRODUCT.md](PRODUCT.md), [Marjea-PRD.md](docs/product/Marjea-PRD.md).
- [docs/features/accounts.md](docs/features/accounts.md), [docs/features/bilingual-search.md](docs/features/bilingual-search.md), [docs/features/translation.md](docs/features/translation.md).
- [docs/features/notifications.md](docs/features/notifications.md), [docs/features/pwa.md](docs/features/pwa.md), [SECURITY.md](SECURITY.md).
- [docs/academic/deliverables.md](docs/academic/deliverables.md): capstone deliverables.
- [docs/design/Marjea-Plan-and-Screens.pdf](docs/design/Marjea-Plan-and-Screens.pdf): project plan and the web screens.
- [docs/design/screens/](docs/design/screens/): the 24 web screens exported from Penpot, in Arabic and English, light and dark (48 PNG files).
- [docs/design/wireframes-mockups/](docs/design/wireframes-mockups/): wireframes and hi-fi mockups of the 10 main screens, Arabic and English (PPTX and PDF); [docs/design/README.md](docs/design/README.md) indexes all design material.
- [docs/academic/presentation/](docs/academic/presentation/): graduation presentation, Arabic and English.
- [docs/academic/book/Marjea_Graduation_Book_Ch1-4.pdf](docs/academic/book/Marjea_Graduation_Book_Ch1-4.pdf) ([Word version](docs/academic/book/Marjea_Graduation_Book_Ch1-4.docx), diagram sources in [docs/academic/book/figures/](docs/academic/book/figures/)): graduation book, chapters 1 to 4, including the design and UI/UX screens.

---

## 8. Limits and disclaimer

Marjea is a graduation prototype. It is not certified, not clinically validated and not production-ready, and it claims no compliance with any healthcare regulation. All names and data are synthetic. The software does not diagnose, prescribe or give treatment advice, and AI output never replaces a clinician's judgment. Deployment requirements (encryption at rest, retention jobs, shared rate-limit store, clinical review, a data-processing agreement with any AI provider) are listed in [docs/features/patient-record.md](docs/features/patient-record.md).

---

## 9. License

All rights reserved. The code is public for academic review only; see [LICENSE](LICENSE). Bug reports and suggestions: [issues](https://github.com/haniyousrii18/MARJEA/issues/new/choose) and [CONTRIBUTING.md](CONTRIBUTING.md).
