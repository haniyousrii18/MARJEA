# In-app notifications

Notifications tell a signed-in patient that something needs their attention and take them to the right place. Their main use, for now, is reminders from the patient's own calendar: recorded visit dates and medicine refill dates. They are **not** an emergency channel, a clinical record, or the state of a workflow: the underlying record is always the truth.

## Design rules
- **Created on the server, after the operation succeeded**, in `backend/src/services/notificationService.ts`. The client can never create one, and a notification problem never fails the operation (it is logged).
- **Recipients are resolved on the server.** Nothing about recipients comes from the request.
- **Minimal content.** A row stores an event type and allow-listed values. No names, diagnoses, lab values, message text or document text. The words shown come from the client translations (`app/i18n/notifications.ts`), in Arabic or English.
- **Deduplicated** by `(recipient, role, dedupe_key)`; the actor is not notified about their own action.
- **Read is not done.** `read_at` means seen; `handled_at` is set only by the server.
- **Authorization is re-checked on every read.** Someone else's notification and a missing one both return 404.
- **Destinations are typed.** The server stores a destination kind and an id, never a URL. The client maps kind to an internal route in `frontend/src/app/notifications/model.ts`; a kind with no mapping has no destination.

## Events in the patient-only app
| Event | Leads to | Triggered |
|---|---|---|
| `reminder.visit` | Home | Yes: a recorded visit is within 7 days |
| `reminder.refill` | Home | Yes: an active medicine's refill date is within 7 days or has passed |
| `account.password_changed` | Settings → security | Yes: `POST /api/account/password` |
| `document.released` | My documents | Only by a clinician reviewing a center document (`POST /api/documents/:id/review`), which patient-only sign-in cannot reach |
| `record.approved` | Symptoms and timeline | No caller exists in the current API |

The service still contains events from the removed multi-center platform (appointments, messages, delegations, coordination, demo requests); nothing in the current patient-only API triggers them and they can be deleted. A password **reset** (not a change while signed in) does not create a notification; the owner gets an email instead (see [accounts.md](accounts.md)).

## Reminders
There is no scheduler: `syncReminders` runs on every `GET /api/notifications*` by a patient, so a reminder appears the next time the app checks. The dedupe key holds the date, so an unchanged date reminds once and a changed one reminds again. A reminder reads as handled once the date is moved or cleared, or the visit has passed, and as unavailable once the entry is deleted. The home page uses the same 7-day window (`frontend/src/app/health/today.ts`).

## API
`GET /api/notifications`, `/summary`, `/unread-count`; `POST /:id/read`, `/:id/dismiss`, `/:id/restore`, `/:id/refresh`, `/read-all`. The client refreshes periodically; there is no real-time channel, email or push.
