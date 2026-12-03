# Academic deliverables — Marjea | مرجع

## 1. Project
**Marjea** — a patient-owned health history and visit-preparation app. Stack: React + Vite + TypeScript, Node.js + Express, PostgreSQL, optional AI provider. Arabic (RTL) first, English supported. Academic prototype, synthetic data only.

## 2. Deliverables
| # | Deliverable | Location |
|---|---|---|
| 1 | Source code | `backend/src/`, `frontend/src/` |
| 2 | Migrations (001-008), rollbacks, seeds | `database/` |
| 3 | README and local setup | `README.md`, `docs/guides/team-guide.md` |
| 4 | Requirements | `docs/product/Marjea-PRD.md`, `PRODUCT.md`, `docs/product/Marjea-Requirements.pdf` (functional and non-functional requirements) |
| 5 | Design and rules of the patient layer | `docs/features/patient-record.md` |
| 6 | Architecture, API, data model | `docs/reference/architecture.md`, `docs/reference/api-spec.md`, `docs/reference/database-erd.md` |
| 7 | Test plan and automated tests | `docs/guides/test-plan.md`, `backend/tests/`, `frontend/tests/` |
| 8 | User guide and demo script | `docs/guides/user-guide.md`, section 4 below |
| 9 | Design system | `DESIGN.md` |
| 10 | System analysis diagrams (context, DFD 0-2, activity, flowchart, use case, sequence, state, class, ERD, ERD mapping) | `docs/diagrams/`; the sources used in the book are in `docs/academic/book/figures/` |
| 11 | Graduation book, chapters 1-4 (Word and PDF) | `docs/academic/book/` |
| 12 | Project plan and the web screens (24 screens, Arabic and English, light and dark) | `docs/design/Marjea-Plan-and-Screens.pdf`, `docs/design/screens/` |
| 13 | Wireframes and hi-fi mockups of the 10 main screens (Arabic and English, PPTX and PDF); the 10 screens printed in the book | `docs/design/wireframes-mockups/`, `docs/design/book-screens/` |
| 14 | Clickable screen prototype; automated accessibility scan | `docs/design/prototype/`, `docs/reference/accessibility-scan.md` |
| 15 | Graduation presentation (Arabic and English, PPTX and PDF) | `docs/academic/presentation/` |

## 3. Report outline
The chapters follow the institute's graduation book template. Chapters 1 to 4 are written (`docs/academic/book/`); chapters 5 to 7 come next. The book already has Appendix A and the Arabic summary.
1. Introduction: overview, motivation (scattered personal health information; history recalled from memory in short consultations), objectives, scope.
2. Background and previous work (personal health records, FHIR, AI assistants in health and their risks).
3. Planning and analysis: plan, the existing situation, requirements (MVP vs future).
4. Design and UI/UX: constraints, risks, data model and UML diagrams, safety boundaries, sharing model, and the user interface screens (section 4.2).
5. Implementation.
6. Testing: automated tests, a usability test with participants (to be run by the team), a safety test set (to be prepared).
7. Conclusion and future work, including limitations.

## 4. Demo script
1. Landing page (AR/EN), then sign in as the demo patient.
2. Record a symptom by voice; show the check step; delete and undo.
3. Upload a document; if a key is set, allow AI reading and confirm one suggestion.
4. Ask the assistant a record question (sources) and a medicine-change question (fixed refusal); type an emergency phrase (fixed message).
5. Prepare a visit, approve it, create a QR, open it on a phone, revoke it, show the expired state and the access history.

## 5. Limitations (honest register)
No live AI provider run yet; safety wording not clinically reviewed; no usability study yet; browser dictation depends on the browser; unencrypted local file storage; in-memory rate limits; no regulatory compliance claimed. See `docs/features/patient-record.md`.

## 6. Future work
Server-side transcription, FHIR import/export, email/push reminders, encryption at rest and retention jobs, clinical review of safety content, formal usability and safety evaluations.
