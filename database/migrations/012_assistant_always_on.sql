-- 012: the assistant is always on for every patient (product decision) —
-- no enable step and no off switch, so the per-patient consent stamp from
-- 005 is obsolete and dropped. Document-analysis AI consent is separate
-- (per document) and unchanged.
ALTER TABLE patient_profiles DROP COLUMN IF EXISTS ai_assistant_consent_at;
