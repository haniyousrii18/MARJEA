-- Rollback of 009.
ALTER TABLE health_entries DROP COLUMN IF EXISTS refill_date;
