-- Rollback for 014_settings_reorganization.sql
DROP TABLE IF EXISTS user_notification_preferences;
DROP INDEX IF EXISTS idx_users_google_sub;
ALTER TABLE users DROP COLUMN IF EXISTS google_sub;
