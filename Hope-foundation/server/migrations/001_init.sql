-- ============================================================
-- 001_init.sql — Core database schema
-- ============================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  email           TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash   TEXT NOT NULL,
  full_name       TEXT NOT NULL,
  phone           TEXT,
  country         TEXT,
  state_region    TEXT,
  address         TEXT,
  role            TEXT NOT NULL DEFAULT 'user'
                    CHECK (role IN ('user', 'admin', 'superadmin')),
  is_active       INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role  ON users(role);

CREATE TABLE IF NOT EXISTS password_resets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TEXT NOT NULL,
  used        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_resets_user ON password_resets(user_id);

CREATE TABLE IF NOT EXISTS charity_programs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  description TEXT,
  is_active   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS loan_products (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  name                TEXT NOT NULL,
  description         TEXT,
  min_amount          REAL,
  max_amount          REAL,
  interest_rate_note  TEXT,
  repayment_terms     TEXT,
  fees_note           TEXT,
  eligibility_note    TEXT,
  is_active           INTEGER NOT NULL DEFAULT 1,
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS charity_applications (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  reference             TEXT NOT NULL UNIQUE,
  user_id               INTEGER NOT NULL,
  program_id            INTEGER,
  full_name             TEXT NOT NULL,
  email                 TEXT NOT NULL,
  phone                 TEXT NOT NULL,
  country               TEXT NOT NULL,
  state_region          TEXT NOT NULL,
  address               TEXT NOT NULL,
  assistance_type       TEXT NOT NULL,
  amount_requested      REAL,
  household_size        INTEGER,
  employment_status     TEXT NOT NULL,
  circumstances         TEXT NOT NULL,
  reason_needed         TEXT NOT NULL,
  expected_improvement  TEXT NOT NULL,
  status                TEXT NOT NULL DEFAULT 'submitted'
                          CHECK (status IN ('submitted','under_review','additional_info','approved','declined')),
  admin_notes           TEXT,
  created_at            TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at            TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES charity_programs(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_charity_user   ON charity_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_charity_status ON charity_applications(status);
CREATE INDEX IF NOT EXISTS idx_charity_ref    ON charity_applications(reference);

CREATE TABLE IF NOT EXISTS loan_applications (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  reference          TEXT NOT NULL UNIQUE,
  user_id            INTEGER NOT NULL,
  product_id         INTEGER,
  full_name          TEXT NOT NULL,
  email              TEXT NOT NULL,
  phone              TEXT NOT NULL,
  country            TEXT NOT NULL,
  address            TEXT NOT NULL,
  employment_status  TEXT NOT NULL,
  income_range       TEXT NOT NULL,
  employment_info    TEXT NOT NULL,
  amount_requested   REAL NOT NULL,
  repayment_period   TEXT NOT NULL,
  purpose            TEXT NOT NULL,
  specific_loan      TEXT,
  status             TEXT NOT NULL DEFAULT 'received'
                       CHECK (status IN ('received','under_review','additional_info','approved','declined','disbursement_pending','disbursed')),
  admin_notes        TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY (product_id) REFERENCES loan_products(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_loan_user   ON loan_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_status ON loan_applications(status);
CREATE INDEX IF NOT EXISTS idx_loan_ref    ON loan_applications(reference);

CREATE TABLE IF NOT EXISTS application_documents (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_type TEXT NOT NULL CHECK (application_type IN ('charity','loan')),
  application_id INTEGER NOT NULL,
  original_name  TEXT NOT NULL,
  stored_name    TEXT NOT NULL,
  mime_type      TEXT,
  size_bytes     INTEGER NOT NULL,
  uploaded_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_docs_app ON application_documents(application_type, application_id);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS announcements (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  body       TEXT,
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contact_info (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  email      TEXT,
  phone      TEXT,
  address    TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id    INTEGER,
  actor_email TEXT,
  action      TEXT NOT NULL,
  target_type TEXT,
  target_id   INTEGER,
  details_json TEXT,
  ip_address  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);