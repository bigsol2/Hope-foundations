/* ============================================================
   middleware/adminPasscode.js
   Allows admin API access with the 4-digit passcode (1999)
   in addition to a real admin account session.
   ============================================================ */

const { optionalAuth } = require('./auth');

const PASSCODE = process.env.ADMIN_PASSCODE || '1999';

function allowPasscodeOrAdmin(req, res, next) {
  const supplied = req.headers['x-admin-passcode'];
  if (supplied && String(supplied) === PASSCODE) {
    req.user = {
      id: 0,
      email: 'passcode-admin@local',
      full_name: 'Administrator',
      role: 'superadmin',
      is_active: 1
    };
    return next();
  }
  return optionalAuth(req, res, () => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required.' });
    if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ message: 'You do not have permission to do that.' });
    }
    next();
  });
}

module.exports = { allowPasscodeOrAdmin, PASSCODE };
