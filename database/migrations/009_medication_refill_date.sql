-- 009: an optional next-refill date the patient records on a medicine; the home page reminds them from it.
ALTER TABLE health_entries ADD COLUMN IF NOT EXISTS refill_date DATE;
