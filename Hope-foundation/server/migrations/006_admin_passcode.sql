-- ============================================================
-- 006_admin_passcode.sql — 4-digit admin passcode column
-- ============================================================

ALTER TABLE users ADD COLUMN passcode_hash TEXT;