-- ============================================================
-- 007_chat_persist.sql
-- Makes chats permanent — no auto-close, no deletion.
-- Only admin manual close or archive.
-- ============================================================

-- Keep an explicit "archived" flag separate from "closed" so nothing is
-- ever deleted, only hidden from the active list by admin choice.
ALTER TABLE chat_threads ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;

-- Store when the last activity was — used only for sorting and display.
-- No expiry behaviour is built on this column anymore.
ALTER TABLE chat_threads ADD COLUMN last_activity_at TEXT;

-- Backfill existing threads so nothing looks "old" after the change.
UPDATE chat_threads SET last_activity_at = COALESCE(updated_at, created_at) WHERE last_activity_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_chat_threads_archived ON chat_threads(is_archived, updated_at);