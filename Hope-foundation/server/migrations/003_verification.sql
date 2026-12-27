-- ============================================================
-- 003_verification.sql — Verification codes + SSN + country_code + signup reason
-- ============================================================

CREATE TABLE IF NOT EXISTS verification_codes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  channel     TEXT NOT NULL CHECK (channel IN ('email','phone')),
  destination TEXT NOT NULL,
  code        TEXT NOT NULL,
  purpose     TEXT NOT NULL CHECK (purpose IN ('signup','reset')),
  expires_at  TEXT NOT NULL,
  used        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_verif_dest ON verification_codes(destination, purpose);

ALTER TABLE users ADD COLUMN country_code TEXT;
ALTER TABLE users ADD COLUMN ssn_digits   TEXT;
ALTER TABLE users ADD COLUMN signup_reason TEXT;