/* ============================================================
   controllers/charity.controller.js
   ============================================================ */

const { run, get, all } = require('../database');
const appService = require('../services/application.service');
const fileService = require('../services/file.service');
const auditService = require('../services/audit.service');
const notifyService = require('../services/notification.service');
const adminAlert = require('../services/adminAlert.service');
const { str, num, int, bool, isValidEmail } = require('../middleware/validate');

async function apply(req, res, next) {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required.' });
    const b = req.body;
    const required = [
      'full_name', 'email', 'phone', 'country', 'state_region', 'address',
      'assistance_type', 'employment_status', 'circumstances', 'reason_needed', 'expected_improvement'
    ];
    for (const key of required) {
      if (!b[key] || !String(b[key]).trim()) {
        return res.status(400).json({ message: `Missing required field: ${key.replace(/_/g,' ')}` });
      }
    }
    if (!isValidEmail(b.email)) return res.status(400).json({ message: 'Invalid email address.' });
    if (!bool(b.privacy_consent) || !bool(b.accurate_declaration)) {
      return res.status(400).json({ message: 'Consent and declaration are required.' });
    }
    
    const reference = appService.generateUniqueReference('charity');
    const insert = run(
      `INSERT INTO charity_applications
        (reference, user_id, full_name, email, phone, country, state_region, address,
         assistance_type, amount_requested, household_size, employment_status,
         circumstances, reason_needed, expected_improvement, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`,
      [
        reference, req.user.id,
        str(b.full_name, 120), str(b.email, 160), str(b.phone, 60),
        str(b.country, 80), str(b.state_region, 120), str(b.address, 400),
        str(b.assistance_type, 60), num(b.amount_requested, null), int(b.household_size, null),
        str(b.employment_status, 60),
        str(b.circumstances, 4000), str(b.reason_needed, 4000), str(b.expected_improvement, 4000)
      ]
    );
    const applicationId = insert.lastInsertRowid;
    
    if (Array.isArray(req.files) && req.files.length) {
      for (const f of req.files) {
        try { fileService.moveToApplicationFolder(f, 'charity', applicationId); }
        catch (err) { console.warn('[charity] file save failed:', err.message); }
      }
    }
    
    auditService.log(req, 'charity.apply', 'charity_application', applicationId, { reference });
    notifyService.create(
      req.user.id, 'Charity Application Submitted',
      `Your charity application (${reference}) has been received and is awaiting review.`,
      true, req.user.email
    );
    
    adminAlert.alert('New charity application',
      `Reference: ${reference}\nApplicant: ${b.full_name}\nEmail: ${b.email}\nType: ${b.assistance_type}\nAmount: ${b.amount_requested || '—'}`);
    
    res.status(201).json({ message: 'Application submitted.', reference, id: applicationId });
  } catch (err) { next(err); }
}

function listMine(req, res, next) {
  try {
    const rows = all(
      'SELECT id, reference, assistance_type, amount_requested, status, created_at, updated_at FROM charity_applications WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ applications: rows });
  } catch (err) { next(err); }
}

module.exports = { apply, listMine };