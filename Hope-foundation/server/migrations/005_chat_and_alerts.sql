-- ============================================================
-- 005_chat_and_alerts.sql — live chat + admin alert setting
-- ============================================================

CREATE TABLE IF NOT EXISTS chat_threads (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER,
  visitor_name TEXT,
  visitor_email TEXT,
  status       TEXT NOT NULL DEFAULT 'open'
                 CHECK (status IN ('open','with_agent','closed')),
  agent_name   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_threads_status ON chat_threads(status, updated_at);

CREATE TABLE IF NOT EXISTS chat_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id  INTEGER NOT NULL,
  sender     TEXT NOT NULL CHECK (sender IN ('user','adam','agent')),
  sender_name TEXT,
  body       TEXT NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (thread_id) REFERENCES chat_threads(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_chat_msg_thread ON chat_messages(thread_id, created_at);

CREATE TABLE IF NOT EXISTS app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO app_settings (key, value) VALUES ('admin_alert_email', 'tylerperrystudioff@gmail.com');