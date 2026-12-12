-- Rollback for 017_emergency_cards.sql
-- Dropping the tables kills every printed emergency card at once (its QR stops resolving), so
-- roll the code back first (or with this) and tell patients their cards no longer work.
DROP TABLE IF EXISTS emergency_card_access_events;
DROP INDEX IF EXISTS idx_emergency_cards_one_active;
DROP INDEX IF EXISTS idx_emergency_cards_patient;
DROP TABLE IF EXISTS emergency_cards;
