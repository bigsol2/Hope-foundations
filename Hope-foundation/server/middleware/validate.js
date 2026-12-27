/* ============================================================
   middleware/validate.js — Server-side validation helpers
   ============================================================ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(v) { return typeof v === 'string' && EMAIL_RE.test(v.trim()); }
function str(v, max = 500) { if (v === null || v === undefined) return ''; return String(v).trim().slice(0, max); }
function num(v, fallback = null) { if (v === null || v === undefined || v === '') return fallback; const n = Number(v); return Number.isFinite(n) ? n : fallback; }
function int(v, fallback = null) { const n = num(v, null); return n === null ? fallback : Math.trunc(n); }
function bool(v) { return v === true || v === 'true' || v === '1' || v === 1; }
function isIn(v, list) { return list.includes(v); }

function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const k of Object.keys(req.body)) {
      if (typeof req.body[k] === 'string') req.body[k] = req.body[k].trim();
    }
  }
  next();
}

module.exports = { isValidEmail, str, num, int, bool, isIn, sanitizeBody };