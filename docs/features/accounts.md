# Accounts: sign-up with email and mobile codes, forgot password, Google sign-in

A person can create their own account with an email address and a password, confirm the address and the mobile number with a 6-digit
code each (one by email, one by text message), and reset a forgotten password from a mailed link. They can also sign up and sign in
with Google, through Clerk when it is configured. The demo account and any account made by an
administrator keep working unchanged.

At sign-up the person also gives the personal details the record needs — first name and family name, mobile number, date of
birth (picked from day / month-by-name / year dropdowns, never typed), an emergency contact, and optionally a blood type,
height and weight — once. They land on the patient profile (and, for height and weight, as its first measurements) instead of
being asked again later. The same details are asked once from a person whose account came from Google, on a "complete your
data" screen, because Google provides only a name and a verified email.

## Flow

| Step | Screen / address | API |
|---|---|---|
| Create an account | Login card, "Create an account" | `POST /api/auth/register` `{ email, password, firstName, familyName, phone, dateOfBirth, emergencyContactName, emergencyContactPhone, bloodType?, heightCm?, weightKg?, lang }` |
| Confirm email and mobile | after sign-up the card asks for both codes (email code and text-message code) | `POST /api/auth/verify-code` `{ email, emailCode, phoneCode }` |
| Send the codes again | "Resend", or on a sign-in refused with `EMAIL_NOT_VERIFIED` | `POST /api/auth/resend-verification` |
| Forgot password | Login card, "Forgot password?", or `/#/forgot-password` | `POST /api/auth/forgot-password` `{ email, lang }` |
| Choose a new password | link `/#/reset-password/<token>` | `POST /api/auth/reset-password` `{ token, newPassword, lang }` |
| Sign up / sign in with Google through Clerk | same buttons, when `VITE_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` are set | Clerk redirect → `/sso-callback` → `/#/clerk` → `POST /api/auth/clerk/exchange` `{ token }` |
| Sign up / sign in with Google (server flow, fallback) | "Sign up with Google" / "Sign in with Google" (under the main button, only when configured) | `GET /api/auth/google/start` → Google → `GET /api/auth/google/callback` → link `/#/google/<code>` → `POST /api/auth/google/exchange` `{ token }` |
| Complete your data | Shown once, while the profile misses the sign-up answers | `GET` / `POST /api/auth/complete-profile` (signed in) |

Sign-in is refused (`EMAIL_NOT_VERIFIED`) until BOTH codes are entered. A reset link does not confirm the account: the mobile number still has to be proven.

## Rules that matter

- **No account enumeration.** `register`, `resend-verification` and `forgot-password` answer `202` the same way whether or not the
  address has an account. Someone who registers an address that already has an account changes nothing; the owner gets an email.
- **Codes** (`verification_codes`, `backend/src/services/verificationCodes.ts`): 6 digits per channel, stored as a hash, valid 15 minutes, dead after 5 wrong tries (ask for new ones); a newer pair replaces the older. The SMS goes out through Twilio when `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM` are set, is printed in the API console in development, and sign-up answers `503 SMS_NOT_CONFIGURED` in production without them.
- **Names and numbers:** a name takes letters only (any script, with spaces, `- ' .`), a mobile number only digits, a leading `+`, spaces and `-`. The site filters while typing and the server enforces it.
- **One account per email, one per mobile number.** A confirmed number is refused for anyone else (`409 PHONE_TAKEN`) at sign-up, in Settings and on the Google "complete your data" screen; an unconfirmed sign-up does not hold a number, and the first to confirm keeps it. Numbers compare as digits only (a leading `00` is ignored; `+20…` and `0…` are not unified).
- **Reset links are single-use and expire:** 1 hour. A newer email cancels the older link. The token is 256
  random bits in the `#fragment` (never in a server log or a Referer header); only its SHA-256 is stored (`auth_tokens`).
- **A reset signs out every other device** (`users.password_changed_at`; `authenticate` rejects older session tokens) and emails
  the owner a notice.
- **Squatting:** an unconfirmed registration is replaced by the latest one for that address, so nobody can hold someone else's email.
- **Rate limits** per address and per client address on every one of these endpoints.
- **Passwords:** at least 8 characters with a letter, a number and a symbol, at most 72 bytes (what bcrypt reads). One rule, in
  `services/passwordPolicy.ts`, shared by sign-up, reset and the account password change.
- **Profile fields are never invented.** What a person types at sign-up is stored; what they did not give stays empty. A
  self-registered patient still has no national id or gender (never asked), and screens show "not recorded" or leave the row out.
  The age is always computed from the date of birth, never stored.
- **One intake, two doors.** `services/profileIntake.ts` validates the sign-up details and is shared by registration and by
  the completion screen, so the two can never drift. A profile counts as complete when the required answers are on it;
  `profileComplete` rides in the sign-in and `/me` payloads, and the app holds an incomplete patient on the completion
  screen instead of the workspace.
- All screens and error messages are in Arabic and English. The server's English `message` is never shown, only its `code`.

## Names

- A name typed in Arabic or Latin letters at sign-up is also written in the other script (`services/names/transliterate.ts`, no AI, no network). At startup the API fills a missing script for existing accounts.
- The patient can change their name in Settings once every 30 days. `POST /api/account/name-preview` shows both scripts before saving, and either one can be corrected. A change during the wait answers `409 NAME_CHANGE_LOCKED`; saving the current name again does not start the wait.
- The patient profile follows the account name. The audit log records which fields changed, never the values.

## Email

`backend/src/services/mail/mail.ts` decides, by configuration only:

- **smtp**: `SMTP_HOST` is set, so real messages are sent through that server (nodemailer). See `.env.example`.
- **dev**: no SMTP and not production. Nothing is sent. The message and its link are printed in the API console, and the "check
  your email" screen says so.
- **off**: no SMTP in production. Sign-up, resend and forgot answer `503 EMAIL_NOT_CONFIGURED`, and the screen says email is not set
  up. The site never claims it mailed something it did not.

To send real email you must supply an SMTP account. Marjea cannot create one for you.

### Using a Gmail address (quickest for trying it)

1. Open your Google Account > **Security**. Turn on **2-Step Verification** if it is off.
2. In Security, open **App passwords**, create one named "Marjea", and copy the 16 letters Google shows (remove the spaces).
   Your normal Gmail password will NOT work here.
3. Put this in `.env` (the file stays on your machine and is never committed):

   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=your.address@gmail.com
   SMTP_PASS=the16letterapppassword
   MAIL_FROM="Marjea <your.address@gmail.com>"
   APP_URL=http://localhost:3000
   ```

   `APP_URL` must be the address you open the website at (the port the frontend prints when it starts), because the links in
   the emails point there.
4. Restart the backend, then check it before trying the website:

   ```
   npm run mail:test --prefix backend -- your.address@gmail.com
   ```

   It logs in to the mail server, sends one test message, and explains a wrong password or a blocked port in plain words.
5. Sign up again on the site. The confirmation email usually arrives within seconds; check Spam the first time.

Gmail limits how much one account can send (a few hundred messages a day) and the message comes from that Gmail address. That is fine
for trying the product. For real use, send from your own domain through a transactional-email service or a company mail server and
set the same `SMTP_*` values.

Until this is done the sign-up and forgot-password screens show a notice that email is not switched on, and no real message is sent.

## Google sign-in

OAuth 2.0 authorization-code flow, run entirely on the server (`backend/src/services/googleAuth.ts`,
`backend/src/routes/googleRoutes.ts`):

- The button appears only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are both set; `GET /api/auth/access-status`
  reports `google: true/false` and the start endpoint answers `503 GOOGLE_NOT_CONFIGURED` otherwise.
- The server exchanges the code itself (the secret never reaches the browser) and verifies the ID token with Google's
  tokeninfo endpoint: signature, expiry, audience, issuer, and `email_verified`. The `state` is a short-lived HMAC-signed
  value carrying only the page language.
- A Google account's email is verified by definition: `email_verified_at` is set at creation and there is no password
  (`password_hash` is NULL; email sign-in with any password fails). An address that already has an account signs into that
  account — Google proved the caller owns the address, which is also what a confirmation link would have proved.
- The callback does not put a session in the address. It stores a one-time handoff code (`auth_tokens`, purpose
  `oauth_handoff`, SHA-256 only, single-use, 10 minutes) and redirects to `/#/google/<code>`; the site exchanges it for the
  usual sign-in payload. Failures redirect to `/#/google-error/<CODE>` and the sign-in screen words the code.
- A first Google sign-in creates a patient profile with only a name and an email, so its session reports
  `profileComplete: false` and the person lands on "complete your data" (above). The name arrives from Google, split into
  first name and family name, and stays editable there.

To switch it on: in Google Cloud Console create an OAuth 2.0 client (Web application) and register the authorized redirect
URI — by default `<APP_URL>/api/auth/google/callback` (the dev proxy and the production reverse proxy both forward `/api`
to the API), or set `GOOGLE_REDIRECT_URI` explicitly. Put the client id and secret in `.env` (never committed) and restart
the backend.

## Before real people use it

Email sign-up stores real email addresses and names. PRODUCT.md still limits the project to synthetic data; a privacy notice, an
account-deletion path and a review of what is logged are needed first.

## Migration

`007_account_access.sql` adds `users.email_verified_at` (default `NOW()`, so every existing and administrator-made account counts as
confirmed), `users.password_changed_at`, `auth_tokens`, and makes `patient_profiles.national_id`, `date_of_birth`, `gender` and `phone`
optional. Its rollback removes email-registered accounts (they cannot exist under the older schema) before restoring those constraints.

`008_name_changes.sql` adds `users.name_changed_at`, empty until the first change made in Settings.

`013_verification_codes.sql` adds `verification_codes` and `users.phone_verified_at`.

`010_google_signin.sql` widens the `auth_tokens` purpose list with `oauth_handoff` (the Google sign-in handoff code). Its
rollback deletes any stored handoff codes and restores the two-purpose list.
