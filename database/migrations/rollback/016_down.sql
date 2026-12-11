-- Rollback for 016_user_sessions.sql
-- Dropping the table ends every recorded session; tokens carrying a sessionId stop working
-- against code that still checks the table, so roll the code back first (or with this).
DROP INDEX IF EXISTS idx_user_sessions_user_active;
DROP TABLE IF EXISTS user_sessions;
