# REST API — Marjea | مرجع

Base path `/api`. JSON in and out. Success: `{ "success": true, "data": ..., "meta"?: ... }`. Error: `{ "success": false, "error": { "code", "message", "details"? } }`. Authenticated routes need `Authorization: Bearer <JWT>` and, unless noted, a **patient** account; any other account gets `403 PATIENT_PROFILE_REQUIRED`. A row that is not the caller's is reported as `404`, never `403`.

## Auth and account
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | `{ email, password, firstName, familyName, phone, dateOfBirth, emergencyContactName, emergencyContactPhone, …, lang }` → `202` the same for a known and an unknown address; sends a code by email and by SMS; `409 PHONE_TAKEN` if a confirmed account has the number; `503 SMS_NOT_CONFIGURED` |
| POST | `/auth/verify-code` | `{ email, emailCode, phoneCode }` both 6-digit codes, valid 15 minutes, five tries; `400 CODE_INVALID` for every failure |
| POST | `/auth/clerk/exchange` | `{ token }` a Clerk session token → the usual sign-in payload |
| POST | `/auth/resend-verification` | `{ email, lang }` → `202` either way |
| POST | `/auth/forgot-password` | `{ email, lang }` → `202` either way; mails a reset link |
| POST | `/auth/reset-password` | `{ token, newPassword, lang }` single-use link, valid 1 hour; signs out every other device |
| GET | `/auth/access-status` | `{ mail }`: `smtp`, `dev` or `off`, so the site can say honestly whether email is sent |
| POST | `/auth/login` | email + password → token, user; `EMAIL_NOT_VERIFIED` until the address is confirmed |
| GET | `/auth/me` | current user |
| GET | `/account` | profile, patient contact details |
| POST | `/account/name-preview` | `{ name }` → `{ ar, en }`: the name in both scripts, as a change would save it |
| PATCH | `/account/profile` | `{ fullNameAr?, fullNameEn?, phone? }`; a missing script is written from the other; the name changes once every 30 days (`409 NAME_CHANGE_LOCKED` with `availableAt`) |
| PATCH | `/account/patient-contact` | edit own contact and emergency contact |
| POST | `/account/password` | change password |
| GET/POST | `/notifications`, `/summary`, `/unread-count`, `/:id/read`, `/:id/dismiss`, `/:id/restore`, `/:id/refresh`, `/read-all` | in-app notifications |
| POST | `/translations` | `{ texts, target }` (1 to 20 strings, `ar` or `en`) → per text `same`, `ok` or `unavailable` with a reason; local engine, no AI |

Account, email and password rules: [accounts.md](../features/accounts.md). Translation: [translation.md](../features/translation.md).

## Health record (`/record`)
| Method | Path | Notes |
|---|---|---|
| GET/POST | `/entries` | `?kind=&status=&limit=&offset=&deleted=1`; kinds: condition, medication, allergy, procedure, measurement, visit |
| PATCH/DELETE | `/entries/:id` | DELETE is a soft delete |
| POST | `/entries/:id/restore` | undo |
| GET/POST | `/symptoms` | `?q=&from=&to=&limit=&offset=`; body: `symptom_description`, `severity` 1-10, `onset_date`, `duration_text`, `frequency`, `better_factors`, `worse_factors`, `notes`, `document_ids`, `captured_via` |
| PATCH/DELETE, POST `/:id/restore` | `/symptoms/:id` | |
| GET | `/search?q=&lang=` | search of the record (no AI), same engine as `/api/search` |
| GET | `/events` | read-only timeline of the patient's record: entries, symptoms, patient visits, document readings and released clinician records, each with origin, certainty, confidence and source. No write verbs exist. |
| GET | `/home` | counts and ids for the Today screen |

Under `/api/portal` (not `/api/record`): `GET /portal/timeline` (`type`, `organizationId`, `from`, `to`, `before`, `limit`; includes `patient_entry`) and `GET /portal/summary` (clinician-approved summary).

## Search (`/search`)
`GET /search?q=&types=&limit=&offset=&lang=` → `{ data: hits, meta: { total, limit, offset, hasMore } }`; patient only, `Cache-Control: no-store`. Rules: [bilingual-search.md](../features/bilingual-search.md).

## Document vault (`/vault`)
| Method | Path | Notes |
|---|---|---|
| GET | `/documents` | `?q=&type=&from=&to=&trash=1&limit=&offset=` |
| POST | `/documents` | JSON upload `{ file_name, content_base64, title?, doc_type?, document_date?, provider_name?, ai_processing_allowed?, symptom_ids?, entry_ids?, visit_ids? }`; 4 MB; type sniffed from bytes |
| GET/PATCH/DELETE | `/documents/:id` | DELETE → trash; also removes the file from any share |
| POST | `/documents/:id/restore` | |
| POST | `/documents/:id/analyze` | `{ confirm: true }`; 503 `AI_NOT_CONFIGURED` when AI is off |
| GET | `/documents/:id/suggestions` | unconfirmed AI readings |
| POST | `/documents/:id/suggestions/:factId/confirm` / `dismiss` | confirm creates a health entry (`source: document`) |
| GET | `/documents/:id/download` (under `/documents`) | the original file |

## Visit summary (`/prep`)
`GET /`, `POST /` (`{ visit_date?, reason?, lang }` builds a draft from the record), `GET /:id`, `PUT /:id` (`{ content, visit_date? }`; sources are verified as the patient's; an approved summary returns to draft), `POST /:id/approve` (`{ confirm: true }`), `DELETE /:id`.

## Sharing
| Method | Path | Notes |
|---|---|---|
| GET | `/shares` | patient's shares with state (active / expired / revoked), counts |
| POST | `/shares` | `{ confirm: true, prep_id, expires_in_hours, document_ids?, include_identity?, label? }` → `{ id, token, expiresAt }`; the token is returned **once** |
| POST | `/shares/:id/revoke` | immediate |
| GET | `/shares/:id/events` | access history (device class, no addresses) |
| POST | `/share-view/view` | **public**, `{ token }` → `{ snapshot, expiresAt }`; 404 `SHARE_NOT_FOUND`, 410 `SHARE_EXPIRED` / `SHARE_REVOKED`, 429 |
| POST | `/share-view/translate` | **public**, `{ token, texts, target }` → translation of wording that is inside that share only; anything else is `not_allowed` |
| POST | `/share-view/document` | **public**, `{ token, document_id }` → file, only if part of the share |

Public responses: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`; 60 requests/min per address and 10 unknown-token attempts per 10 minutes.

## Assistant (`/assistant`)
| Method | Path | Notes |
|---|---|---|
| GET | `/status` | `{ configured, provider, model, maxPerHour }` |
| POST | `/chat` | `{ messages: [{role, content}], lang }` (≤14 messages, ≤2000 chars). Reply kinds: `urgent`, `refused` (fixed text, no model), `reply` with `intent`, `message`, validated `citations`, `nextQuestion`, `symptomDraft`, `navigateTo`. 503 `AI_NOT_CONFIGURED`, 504 `AI_TIMEOUT`, 429 |
| POST | `/overview` | `{ prep_id }` AI wording for the summary overview |
| POST | `/safety` | `{ text, lang }` fixed emergency check for form text; no AI |

The assistant is always on for every patient (product decision): no enable step and no off switch; only the server-side provider configuration gates it.

The assistant cannot write: a proposed symptom is saved only when the patient posts it to `/record/symptoms`.

## Documents shared with the older center model
`/documents` (GET list/one, `/:id/download`, POST upload, `/:id/review`) and, under `/documents`, `/ai/status`, `/facts`, `/:id/processing`, `/:id/process`, `/:id/ai-consent`, `/:id/facts`, `/:id/facts/:factId/review` remain for documents tied to a center and for AI processing state.

## Health check
`GET /health`.
