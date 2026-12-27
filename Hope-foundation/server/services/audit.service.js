/* ============================================================
   services/audit.service.js — Write audit log entries
   ============================================================ */

const { run } = require('../database');

function log(req, action, targetType = null, targetId = null, details = null) {
  try {
    const actor = req.user || {};
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim()
            || req.ip
            || req.connection?.remoteAddress
            || 'unknown';

    run(
      `INSERT INTO audit_logs
        (actor_id, actor_email, action, target_type, target_id, details_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [actor.id || null, actor.email || null, action, targetType, targetId,
       details ? JSON.stringify(details) : null, ip]
    );
  } catch (err) {
    console.error('[audit] failed:', err.message);
  }
}

module.exports = { log };