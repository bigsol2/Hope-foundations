/* ============================================================
   migrate.js — Standalone migration runner
   Run with:  node server/migrations/migrate.js
   ============================================================ */

const { runMigrations, DB_PATH } = require('../database');

console.log('[migrate] database:', DB_PATH);
runMigrations();
console.log('[migrate] done.');