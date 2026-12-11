-- Rollback of 012: restore the (empty) consent stamp column.
ALTER TABLE patient_profiles ADD COLUMN IF NOT EXISTS ai_assistant_consent_at TIMESTAMPTZ;
