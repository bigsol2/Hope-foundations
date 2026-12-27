/* ============================================================
   database.js — SQLite connection + helpers
   ============================================================ */

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH  = process.env.DB_PATH  || path.join(DATA_DIR, 'app.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function run(sql, params = []) { return db.prepare(sql).run(params); }
function get(sql, params = []) { return db.prepare(sql).get(params); }
function all(sql, params = []) { return db.prepare(sql).all(params); }
function transaction(fn) { return db.transaction(fn)(); }

function runMigrations() {
  const dir = path.join(__dirname, 'migrations');
  if (!fs.existsSync(dir)) return;

  const files = fs.readdirSync(dir)
    .filter(f => /^\d+_.+\.sql$/.test(f))
    .sort();

  /* Ensure every migration is idempotent for repeated startups.
     Wrap each in a try/catch so an "already exists" column error
     (e.g. ALTER TABLE ADD COLUMN after it ran once) is safely ignored. */
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    try {
      db.exec(sql);
      console.log('[db] applied migration:', file);
    } catch (err) {
      const msg = String(err.message || '');
      if (/duplicate column name|already exists/i.test(msg)) {
        /* Already applied in a previous run — safe to skip. */
        console.log('[db] migration already applied:', file);
      } else {
        console.error('[db] migration failed:', file, msg);
        throw err;
      }
    }
  }
}

module.exports = {
  db,
  run,
  get,
  all,
  transaction,
  runMigrations,
  DB_PATH
};