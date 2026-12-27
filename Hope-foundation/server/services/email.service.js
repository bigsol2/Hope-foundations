/* ============================================================
   services/email.service.js — Optional SMTP email
   ============================================================ */

let transporter = null;
let ready = false;

function init() {
  if (ready) return;
  ready = true;
  if (!process.env.SMTP_HOST) return;

  try {
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
    });
  } catch (err) {
    console.warn('[email] nodemailer not installed or failed to init:', err.message);
  }
}

async function send(to, subject, text) {
  init();
  if (!transporter) return { skipped: true };
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || 'no-reply@tylerperryhope.org',
      to, subject, text
    });
    return { sent: true };
  } catch (err) {
    console.error('[email] send failed:', err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = { send };