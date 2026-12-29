/* ============================================================
   controllers/loan.controller.js
   - Loan product is optional now that the dropdown was removed
   - If product is missing or inactive, stores product_id = null
     instead of blocking submission
   ============================================================ */

const { run, get, all } = require('../database');
const appService = require('../services/application.service');
const fileService = require('../services/file.service');
const auditService = require('../services/audit.service');
const notifyService = require('../services/notification.service');
const adminAlert = require('../services/adminAlert.service');
const { str, num, bool, isValidEmail } = require('../middleware/validate');

async function apply(req, res, next) {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required.' });
    const b = req.body;
    
    const required = [
      'full_name', 'email', 'phone', 'country', 'address',
      'employment_status', 'income_range', 'employment_info',
      'amount_requested', 'repayment_period', 'purpose'
    ];
    for (const key of required) {
      if (!b[key] || !String(b[key]).trim()) {
        return res.status(400).json({ message: `Missing required field: ${key.replace(/_/g,' ')}` });
      }
    }
    if (!isValidEmail(b.email)) return res.status(400).json({ message: 'Invalid email address.' });
    
    /* Loan product: optional — use only if it exists AND is active; otherwise null */
    let productId = null;
    if (b.product_id !== undefined && b.product_id !== null && String(b.product_id).trim() !== '') {
      const parsed = parseInt(b.product_id, 10);
      if (Number.isFinite(parsed)) {
        const product = get('SELECT id, is_active FROM loan_products WHERE id = ?', [parsed]);
        if (product && product.is_active) {
          productId = product.id;
        }
      }
    }
    
    if (!bool(b.privacy_consent) || !bool(b.accurate_declaration)) {
      return res.status(400).json({ message: 'Consent and declaration are required.' });
    }
    const amount = num(b.amount_requested, null);
    if (amount === null || amount <= 0) return res.status(400).json({ message: 'Please enter a valid loan amount.' });
    
    const reference = appService.generateUniqueReference('loan');
    const insert = run(
      `INSERT INTO loan_applications
        (reference, user_id, product_id, full_name, email, phone, country, address,
         employment_status, income_range, employment_info,
         amount_requested, repayment_period, purpose, specific_loan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received')`,
      [
        reference, req.user.id, productId,
        str(b.full_name, 120), str(b.email, 160), str(b.phone, 60),
        str(b.country, 80), str(b.address, 400),
        str(b.employment_status, 60), str(b.income_range, 60), str(b.employment_info, 2000),
        amount, str(b.repayment_period, 20), str(b.purpose, 1000),
        str(b.specific_loan, 1000) || null
      ]
    );
    const applicationId = insert.lastInsertRowid;
    
    if (Array.isArray(req.files) && req.files.length) {
      for (const f of req.files) {
        try { fileService.moveToApplicationFolder(f, 'loan', applicationId); }
        catch (err) { console.warn('[loan] file save failed:', err.message); }
      }
    }
    
    auditService.log(req, `LOAN APPLIED → ${reference} — ${b.full_name} (${b.email})`, 'loan_application', applicationId, { reference, amount });
    notifyService.create(
      req.user.id, 'Loan Application Received',
      `Your loan application (${reference}) has been received and is awaiting review.`,
      true, req.user.email
    );
    
    adminAlert.alert('New loan application',
      `Reference: ${reference}\nApplicant: ${b.full_name}\nEmail: ${b.email}\nAmount: ${amount}\nPurpose: ${b.purpose}\nSpecific: ${b.specific_loan || '—'}`);
    
    res.status(201).json({ message: 'Loan application submitted.', reference, id: applicationId });
  } catch (err) { next(err); }
}

function listMine(req, res, next) {
  try {
    const rows = all(
      'SELECT id, reference, amount_requested, repayment_period, status, created_at, updated_at FROM loan_applications WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ applications: rows });
  } catch (err) { next(err); }
}

module.exports = { apply, listMine };