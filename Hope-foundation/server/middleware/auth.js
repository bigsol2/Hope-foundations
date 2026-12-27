/* ============================================================
   middleware/auth.js — JWT auth via httpOnly cookie
   - Session cookie lasts 1 full year
   - No forced re-login unless the token is truly invalid
   ============================================================ */

const jwt = require('jsonwebtoken');
const { get } = require('../database');

const COOKIE_NAME = process.env.COOKIE_NAME || 'hof_token';
const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE_ME_IN_ENV';

/* 1 year in milliseconds */
const COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '365d' });
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/'
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

function extractToken(req) {
  if (req.cookies && req.cookies[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7);
  return null;
}

function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = get(
      'SELECT id, email, full_name, role, is_active FROM users WHERE id = ?',
      [decoded.sub]
    );
    if (user && user.is_active) req.user = user;
  } catch (_) {}
  next();
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ message: 'Authentication required.' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = get(
      'SELECT id, email, full_name, role, is_active FROM users WHERE id = ?',
      [decoded.sub]
    );
    if (!user) return res.status(401).json({ message: 'Account not found.' });
    if (!user.is_active) return res.status(403).json({ message: 'Account is disabled.' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired session.' });
  }
}

module.exports = {
  COOKIE_NAME,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  optionalAuth,
  requireAuth
};