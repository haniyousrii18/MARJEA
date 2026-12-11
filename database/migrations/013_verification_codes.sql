-- 011: Sign-up verification by code.
-- A new account proves its email AND its mobile number with a 6-digit code each (sent by email and by SMS). One live code per
-- user and channel; only its hash is stored, it expires, and it dies after too many wrong tries.
-- users.phone_verified_at records when the number was proven. A verified number belongs to one account (checked in the API).
CREATE TABLE IF NOT EXISTS verification_codes (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel VARCHAR(5) NOT NULL CHECK (channel IN ('email', 'phone')),
    code_hash CHAR(64) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, channel)
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified_at TIMESTAMPTZ;
