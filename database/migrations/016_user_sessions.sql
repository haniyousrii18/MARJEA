-- 016: server-side sign-in sessions (Settings > Security > Sessions & devices).
-- A JWT alone cannot be revoked or listed, so every sign-in now also writes a row here and the
-- token carries that row's id (sessionId). The auth middleware checks the row on every request:
-- a revoked or expired session's token stops working immediately, which is what makes
-- "end this session" in Settings real instead of cosmetic. expires_at mirrors the token's own
-- lifetime (24 h, or 30 days with "keep me signed in"), so the list never shows a session whose
-- token has already died. user_agent is kept (truncated by the app) only to name the device and
-- browser in the list; ip_address is kept for the account's own security review and is not shown.
-- Tokens issued before this migration carry no sessionId and are refused: everyone signs in once
-- more after it is applied, rather than old unrevocable tokens living on invisibly.
-- Rollback: database/migrations/rollback/016_down.sql.
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL DEFAULT 'password',
    user_agent TEXT,
    ip_address TEXT,
    remember BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_active
    ON user_sessions (user_id, created_at DESC)
    WHERE revoked_at IS NULL;
