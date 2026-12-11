-- 010: Sign-in with Google.
-- auth_tokens gains a third purpose: 'oauth_handoff', the one-time code the Google OAuth callback leaves for the
-- site to exchange for a session. Like the emailed links it is single-use, expires quickly (10 minutes) and only
-- its SHA-256 is stored. Nothing else changes: a Google account is an ordinary users row whose auth_provider_id
-- is 'google_<subject>' and whose password_hash is NULL, with email_verified_at set at creation (Google has
-- already proved the address).
ALTER TABLE auth_tokens DROP CONSTRAINT IF EXISTS auth_tokens_purpose_check;
ALTER TABLE auth_tokens ADD CONSTRAINT auth_tokens_purpose_check
    CHECK (purpose IN ('verify_email', 'reset_password', 'oauth_handoff'));
