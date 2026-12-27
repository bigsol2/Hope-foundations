/* ============================================================
   middleware/role.js — Role-based access control
   ============================================================ */

function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required.' });
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to do that.' });
    }
    next();
  };
}

const requireAdmin = requireRole('admin', 'superadmin');

module.exports = { requireRole, requireAdmin };