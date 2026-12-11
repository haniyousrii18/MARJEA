-- 017: the emergency QR card (Settings > Privacy & sharing > Emergency card).
-- A physical card the patient carries: its QR opens a public, read-only, essentials-only page
-- (name, blood type, allergies, chronic conditions, current medications, emergency contact) with
-- no account. Unlike a visit share this token is long-lived — it lives until the patient revokes
-- it (card lost) or reissues (old QR dies, a new one is printed). Only the SHA-256 of the
-- 256-bit token is stored, exactly like record_shares: the token is shown once, at issue, for
-- printing, and a database leak gives nobody a working card. One active card per patient,
-- enforced by the partial unique index; revoked rows stay so the patient keeps the history
-- (issued/revoked times, how often each card was opened).
-- emergency_card_access_events records each opening (and each attempt on a revoked card) with a
-- device class and a keyed, truncated address hash — never the address itself, never content.
-- Rollback: database/migrations/rollback/017_down.sql.
CREATE TABLE IF NOT EXISTS emergency_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    view_count INT NOT NULL DEFAULT 0,
    last_viewed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_emergency_cards_one_active
    ON emergency_cards (patient_id)
    WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_emergency_cards_patient
    ON emergency_cards (patient_id, issued_at DESC);

CREATE TABLE IF NOT EXISTS emergency_card_access_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    card_id UUID NOT NULL REFERENCES emergency_cards(id) ON DELETE CASCADE,
    event VARCHAR(20) NOT NULL,
    device VARCHAR(10),
    ip_hash CHAR(16),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT emergency_card_access_event_chk CHECK (event IN ('view', 'denied_revoked'))
);
CREATE INDEX IF NOT EXISTS idx_emergency_card_access_card
    ON emergency_card_access_events (card_id, occurred_at DESC);
