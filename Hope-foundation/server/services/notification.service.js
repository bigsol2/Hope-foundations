/* ============================================================
   services/notification.service.js — In-app notifications
   ============================================================ */

const { run } = require('../database');
const emailService = require('./email.service');

function create(userId, title, body, sendEmail = false, userEmail = null) {
  try {
    run('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)', [userId, title, body || '']);
    if (sendEmail && userEmail) {
      emailService.send(userEmail, title, body || '').catch(() => {});
    }
  } catch (err) {
    console.error('[notify] failed:', err.message);
  }
}

function notifyStatusChange(userId, userEmail, kind, reference, newStatus) {
  const labels = {
    submitted: 'Application Submitted',
    received: 'Application Received',
    under_review: 'Application Under Review',
    additional_info: 'Additional Information Required',
    approved: 'Application Approved',
    declined: 'Application Declined',
    disbursement_pending: 'Disbursement Pending',
    disbursed: 'Disbursement Confirmed'
  };
  const label = labels[newStatus] || 'Application Update';
  const body = `Your ${kind === 'charity' ? 'charity' : 'loan'} application ${reference} is now: ${label}.`;
  create(userId, label, body, true, userEmail);
}

module.exports = { create, notifyStatusChange };