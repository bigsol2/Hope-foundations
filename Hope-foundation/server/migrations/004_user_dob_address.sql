-- ============================================================
-- 004_user_dob_address.sql — adds date of birth to users
-- ============================================================

ALTER TABLE users ADD COLUMN dob_day   INTEGER;
ALTER TABLE users ADD COLUMN dob_month INTEGER;
ALTER TABLE users ADD COLUMN dob_year  INTEGER;