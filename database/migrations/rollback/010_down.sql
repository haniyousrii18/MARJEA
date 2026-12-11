-- Rollback of 010. Handoff codes are short-lived and single-use, so any still stored are simply removed before
-- the purpose list goes back to the two emailed links.
DELETE FROM auth_tokens WHERE purpose = 'oauth_handoff';

ALTER TABLE auth_tokens DROP CONSTRAINT IF EXISTS auth_tokens_purpose_check;
ALTER TABLE auth_tokens ADD CONSTRAINT auth_tokens_purpose_check
    CHECK (purpose IN ('verify_email', 'reset_password'));
