/* ============================================================
   controllers/user.controller.js
   ============================================================ */

const { run, get, all } = require('../database');
const { str } = require('../middleware/validate');
const auditService = require('../services/audit.service');

function listCharity(req, res, next) {
  try {
    const rows = all(
      'SELECT id, reference, assistance_type, amount_requested, status, created_at, updated_at FROM charity_applications WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ applications: rows });
  } catch (err) { next(err); }
}

function listLoans(req, res, next) {
  try {
    const rows = all(
      'SELECT id, reference, amount_requested, repayment_period, status, created_at, updated_at FROM loan_applications WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ applications: rows });
  } catch (err) { next(err); }
}

function listNotifications(req, res, next) {
  try {
    const rows = all(
      'SELECT id, title, body, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
      [req.user.id]
    );
    res.json({ notifications: rows });
  } catch (err) { next(err); }
}

function markNotificationsRead(req, res, next) {
  try {
    run('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [req.user.id]);
    res.json({ message: 'Notifications marked as read.' });
  } catch (err) { next(err); }
}

function updateProfile(req, res, next) {
  try {
    const full_name = str(req.body.full_name, 120);
    const phone = str(req.body.phone, 60);
    const country = str(req.body.country, 80);
    const state_region = str(req.body.state_region, 120);
    const address = str(req.body.address, 400);
    
    run(
      `UPDATE users SET
         full_name = COALESCE(NULLIF(?, ''), full_name),
         phone = ?, country = ?, state_region = ?, address = ?,
         updated_at = datetime('now')
       WHERE id = ?`,
      [full_name, phone || null, country || null, state_region || null, address || null, req.user.id]
    );
    
    auditService.log(req, 'user.update_profile', 'user', req.user.id);
    const updated = get(
      'SELECT id, email, full_name, phone, country, state_region, address, role FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ message: 'Profile updated.', user: updated });
  } catch (err) { next(err); }
}

module.exports = { listCharity, listLoans, listNotifications, markNotificationsRead, updateProfile };