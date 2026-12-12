-- 018: the patient may re-view the QR/link of their ONE active share.
-- token_encrypted holds the share token AES-256-GCM-encrypted with a server-only
-- key (never plaintext); it is cleared on revoke and once the link expires.
-- Numbered 018 because open PR #124 uses 014-017; merge after it or renumber.
ALTER TABLE record_shares ADD COLUMN IF NOT EXISTS token_encrypted TEXT;
