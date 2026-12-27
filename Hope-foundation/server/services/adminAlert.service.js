/* ============================================================
   services/adminAlert.service.js — Email alerts to administrator
   ============================================================ */

const { get } = require('../database');
const emailService = require('./email.service');

function getAdminEmail() {
  try {
    const row = get("SELECT value FROM app_settings WHERE key = 'admin_alert_email'");
    if (row && row.value) return row.value;
  } catch (_) {}
  return process.env.CONTACT_TO || process.env.SMTP_FROM || null;
}

async function alert(subject, body) {
  const to = getAdminEmail();
  if (!to) return { skipped: true, reason: 'no admin email configured' };
  return emailService.send(to, `[Tyler Perry Hope & Foundation] ${subject}`, body);
}

module.exports = { alert, getAdminEmail };