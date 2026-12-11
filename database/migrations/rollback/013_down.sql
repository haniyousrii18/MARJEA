DROP TABLE IF EXISTS verification_codes;
ALTER TABLE users DROP COLUMN IF EXISTS phone_verified_at;
