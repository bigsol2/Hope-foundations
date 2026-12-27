/* ============================================================
   services/auth.service.js — Password hashing, tokens, sessions
   ============================================================ */

const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { get, run } = require('../database');

const SALT_ROUNDS = 12;

async function hashPassword(plain) { return bcrypt.hash(plain, SALT_ROUNDS); }
async function verifyPassword(plain, hash) { return bcrypt.compare(plain, hash); }

function generateResetToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

function storeResetToken(userId, tokenHash) {
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  run('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [userId, tokenHash, expiresAt]);
}

function consumeResetToken(tokenHash) {
  const row = get('SELECT * FROM password_resets WHERE token_hash = ? AND used = 0', [tokenHash]);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  run('UPDATE password_resets SET used = 1 WHERE id = ?', [row.id]);
  return row;
}

module.exports = { hashPassword, verifyPassword, generateResetToken, storeResetToken, consumeResetToken };