-- 014: settings reorganization.
--  * users.google_sub: the Google subject linked to the account, recorded explicitly so the
--    settings page can show the linked state and unlink it. Until now the link existed only
--    implicitly (auth_provider_id = 'google_<subject>' for accounts created by Google, and
--    nothing at all for an email account that later signed in with Google). Backfilled from
--    auth_provider_id; the Google callback keeps it current on every Google sign-in.
--  * user_notification_preferences: the reminder choices from Settings > Notifications,
--    persisted server-side. One row per account, created on first save; a missing row means
--    the defaults below. Push notifications have no column: there is no push infrastructure
--    yet, and the settings page marks that row "coming soon" instead of storing a dead choice.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT;
UPDATE users SET google_sub = substring(auth_provider_id FROM 8)
 WHERE google_sub IS NULL AND auth_provider_id LIKE 'google_%';
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_key ON users (google_sub) WHERE google_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_notification_preferences (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    visit_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    medication_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    measurement_reminders BOOLEAN NOT NULL DEFAULT FALSE,
    email_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
