/* ============================================================
   controllers/admin.controller.js
   ============================================================ */

const fs = require('fs');
const { run, get, all } = require('../database');
const appService = require('../services/application.service');
const auditService = require('../services/audit.service');
const notifyService = require('../services/notification.service');
const fileService = require('../services/file.service');
const exportService = require('../services/export.service');
const { str, num, bool, isIn } = require('../middleware/validate');

function stats(req, res, next) {
  try {
    const s = {
      users:            get('SELECT COUNT(*) AS c FROM users').c,
      charity_total:    get('SELECT COUNT(*) AS c FROM charity_applications').c,
      loan_total:       get('SELECT COUNT(*) AS c FROM loan_applications').c,
      charity_pending:  get("SELECT COUNT(*) AS c FROM charity_applications WHERE status IN ('submitted','under_review')").c,
      loan_pending:     get("SELECT COUNT(*) AS c FROM loan_applications WHERE status IN ('received','under_review')").c,
      charity_approved: get("SELECT COUNT(*) AS c FROM charity_applications WHERE status = 'approved'").c,
      loan_approved:    get("SELECT COUNT(*) AS c FROM loan_applications WHERE status = 'approved'").c
    };
    res.json({ stats: s });
  } catch (err) { next(err); }
}

function listCharity(req, res, next) {
  try {
    const rows = all(
      `SELECT id, reference, full_name, email, assistance_type, amount_requested, status, created_at
       FROM charity_applications ORDER BY created_at DESC LIMIT 500`
    );
    res.json({ applications: rows });
  } catch (err) { next(err); }
}

function getCharity(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid id.' });
    const application = get('SELECT * FROM charity_applications WHERE id = ?', [id]);
    if (!application) return res.status(404).json({ message: 'Not found.' });
    const documents = fileService.listDocuments('charity', id);
    res.json({ application, documents });
  } catch (err) { next(err); }
}

function updateCharity(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const application = get('SELECT * FROM charity_applications WHERE id = ?', [id]);
    if (!application) return res.status(404).json({ message: 'Not found.' });

    const newStatus = str(req.body.status, 40);
    const adminNotes = str(req.body.admin_notes, 4000);
    if (newStatus && !isIn(newStatus, appService.CHARITY_STATUSES)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }
    const statusToSave = newStatus || application.status;

    run(
      "UPDATE charity_applications SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?",
      [statusToSave, adminNotes || null, id]
    );

    auditService.log(req, 'charity.update_status', 'charity_application', id, {
      from: application.status, to: statusToSave
    });

    if (statusToSave !== application.status) {
      notifyService.notifyStatusChange(application.user_id, application.email, 'charity', application.reference, statusToSave);
    }

    const updated = get('SELECT * FROM charity_applications WHERE id = ?', [id]);
    res.json({ message: 'Application updated.', application: updated });
  } catch (err) { next(err); }
}

function exportCharity(req, res, next) {
  try {
    const rows = all('SELECT * FROM charity_applications ORDER BY created_at DESC');
    const csv = exportService.toCSV(rows, [
      { label: 'Reference',         value: r => r.reference },
      { label: 'Full Name',         value: r => r.full_name },
      { label: 'Email',             value: r => r.email },
      { label: 'Phone',             value: r => r.phone },
      { label: 'Country',           value: r => r.country },
      { label: 'State/Region',      value: r => r.state_region },
      { label: 'Address',           value: r => r.address },
      { label: 'Assistance Type',   value: r => r.assistance_type },
      { label: 'Amount Requested',  value: r => r.amount_requested },
      { label: 'Household Size',    value: r => r.household_size },
      { label: 'Employment Status', value: r => r.employment_status },
      { label: 'Status',            value: r => r.status },
      { label: 'Submitted',         value: r => r.created_at },
      { label: 'Last Updated',      value: r => r.updated_at }
    ]);
    auditService.log(req, 'charity.export_csv');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="charity-applications-${Date.now()}.csv"`);
    res.send(csv);
  } catch (err) { next(err); }
}

function listLoans(req, res, next) {
  try {
    const rows = all(
      `SELECT id, reference, full_name, email, amount_requested, repayment_period, status, created_at
       FROM loan_applications ORDER BY created_at DESC LIMIT 500`
    );
    res.json({ applications: rows });
  } catch (err) { next(err); }
}

function getLoan(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid id.' });
    const application = get('SELECT * FROM loan_applications WHERE id = ?', [id]);
    if (!application) return res.status(404).json({ message: 'Not found.' });
    const documents = fileService.listDocuments('loan', id);
    res.json({ application, documents });
  } catch (err) { next(err); }
}

function updateLoan(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const application = get('SELECT * FROM loan_applications WHERE id = ?', [id]);
    if (!application) return res.status(404).json({ message: 'Not found.' });

    const newStatus = str(req.body.status, 40);
    const adminNotes = str(req.body.admin_notes, 4000);
    if (newStatus && !isIn(newStatus, appService.LOAN_STATUSES)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }
    const statusToSave = newStatus || application.status;

    run(
      "UPDATE loan_applications SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?",
      [statusToSave, adminNotes || null, id]
    );

    auditService.log(req, 'loan.update_status', 'loan_application', id, {
      from: application.status, to: statusToSave
    });

    if (statusToSave !== application.status) {
      notifyService.notifyStatusChange(application.user_id, application.email, 'loan', application.reference, statusToSave);
    }

    const updated = get('SELECT * FROM loan_applications WHERE id = ?', [id]);
    res.json({ message: 'Application updated.', application: updated });
  } catch (err) { next(err); }
}

function exportLoans(req, res, next) {
  try {
    const rows = all('SELECT * FROM loan_applications ORDER BY created_at DESC');
    const csv = exportService.toCSV(rows, [
      { label: 'Reference',         value: r => r.reference },
      { label: 'Full Name',         value: r => r.full_name },
      { label: 'Email',             value: r => r.email },
      { label: 'Phone',             value: r => r.phone },
      { label: 'Country',           value: r => r.country },
      { label: 'Address',           value: r => r.address },
      { label: 'Employment Status', value: r => r.employment_status },
      { label: 'Income Range',      value: r => r.income_range },
      { label: 'Amount Requested',  value: r => r.amount_requested },
      { label: 'Repayment Period',  value: r => r.repayment_period },
      { label: 'Purpose',           value: r => r.purpose },
      { label: 'Specific Loan',     value: r => r.specific_loan || '' },
      { label: 'Status',            value: r => r.status },
      { label: 'Submitted',         value: r => r.created_at },
      { label: 'Last Updated',      value: r => r.updated_at }
    ]);
    auditService.log(req, 'loan.export_csv');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="loan-applications-${Date.now()}.csv"`);
    res.send(csv);
  } catch (err) { next(err); }
}

function getDocument(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const doc = get('SELECT * FROM application_documents WHERE id = ?', [id]);
    if (!doc) return res.status(404).json({ message: 'Document not found.' });
    const abs = fileService.getDocumentPath(doc);
    if (!abs) return res.status(404).json({ message: 'Document file is missing.' });
    auditService.log(req, 'document.open', 'application_document', id);
    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.original_name)}"`);
    fs.createReadStream(abs).pipe(res);
  } catch (err) { next(err); }
}

function listUsers(req, res, next) {
  try {
    const rows = all(
      `SELECT id, email, full_name, phone, country_code, address,
              dob_day, dob_month, dob_year, ssn_digits, signup_reason,
              role, is_active, created_at
       FROM users ORDER BY created_at DESC LIMIT 500`
    );
    res.json({ users: rows });
  } catch (err) { next(err); }
}

function listPrograms(req, res, next) {
  try { res.json({ programs: all('SELECT * FROM charity_programs ORDER BY id ASC') }); }
  catch (err) { next(err); }
}

function createProgram(req, res, next) {
  try {
    const name = str(req.body.name, 120);
    const description = str(req.body.description, 2000);
    if (!name) return res.status(400).json({ message: 'Name is required.' });
    const r = run('INSERT INTO charity_programs (name, description, is_active) VALUES (?, ?, ?)',
      [name, description || null, bool(req.body.is_active) ? 1 : 0]);
    auditService.log(req, 'program.create', 'charity_program', r.lastInsertRowid, { name });
    res.status(201).json({ message: 'Program created.', id: r.lastInsertRowid });
  } catch (err) { next(err); }
}

function updateProgram(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const row = get('SELECT * FROM charity_programs WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ message: 'Not found.' });
    run("UPDATE charity_programs SET name = ?, description = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?",
      [str(req.body.name, 120) || row.name, str(req.body.description, 2000) || null, bool(req.body.is_active) ? 1 : 0, id]);
    auditService.log(req, 'program.update', 'charity_program', id);
    res.json({ message: 'Program updated.' });
  } catch (err) { next(err); }
}

function listProducts(req, res, next) {
  try { res.json({ products: all('SELECT * FROM loan_products ORDER BY id ASC') }); }
  catch (err) { next(err); }
}

function createProduct(req, res, next) {
  try {
    const b = req.body;
    const name = str(b.name, 120);
    if (!name) return res.status(400).json({ message: 'Name is required.' });
    const r = run(
      `INSERT INTO loan_products
        (name, description, min_amount, max_amount, interest_rate_note, repayment_terms,
         fees_note, eligibility_note, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, str(b.description, 2000) || null, num(b.min_amount, null), num(b.max_amount, null),
       str(b.interest_rate_note, 1000) || null, str(b.repayment_terms, 1000) || null,
       str(b.fees_note, 1000) || null, str(b.eligibility_note, 2000) || null,
       bool(b.is_active) ? 1 : 0]
    );
    auditService.log(req, 'loan_product.create', 'loan_product', r.lastInsertRowid, { name });
    res.status(201).json({ message: 'Loan product created.', id: r.lastInsertRowid });
  } catch (err) { next(err); }
}

function updateProduct(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const row = get('SELECT * FROM loan_products WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ message: 'Not found.' });
    const b = req.body;
    run(
      `UPDATE loan_products SET
         name = ?, description = ?, min_amount = ?, max_amount = ?,
         interest_rate_note = ?, repayment_terms = ?, fees_note = ?,
         eligibility_note = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [str(b.name, 120) || row.name, str(b.description, 2000) || null,
       num(b.min_amount, null), num(b.max_amount, null),
       str(b.interest_rate_note, 1000) || null, str(b.repayment_terms, 1000) || null,
       str(b.fees_note, 1000) || null, str(b.eligibility_note, 2000) || null,
       bool(b.is_active) ? 1 : 0, id]
    );
    auditService.log(req, 'loan_product.update', 'loan_product', id);
    res.json({ message: 'Loan product updated.' });
  } catch (err) { next(err); }
}

function listAnnouncements(req, res, next) {
  try { res.json({ announcements: all('SELECT * FROM announcements ORDER BY created_at DESC') }); }
  catch (err) { next(err); }
}

function createAnnouncement(req, res, next) {
  try {
    const title = str(req.body.title, 200);
    const body = str(req.body.body, 4000);
    if (!title) return res.status(400).json({ message: 'Title is required.' });
    const r = run('INSERT INTO announcements (title, body, is_active) VALUES (?, ?, ?)',
      [title, body || null, bool(req.body.is_active) ? 1 : 0]);
    auditService.log(req, 'announcement.create', 'announcement', r.lastInsertRowid);
    res.status(201).json({ message: 'Announcement created.', id: r.lastInsertRowid });
  } catch (err) { next(err); }
}

function updateAnnouncement(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const row = get('SELECT * FROM announcements WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ message: 'Not found.' });
    run("UPDATE announcements SET title = ?, body = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?",
      [str(req.body.title, 200) || row.title, str(req.body.body, 4000) || null, bool(req.body.is_active) ? 1 : 0, id]);
    auditService.log(req, 'announcement.update', 'announcement', id);
    res.json({ message: 'Announcement updated.' });
  } catch (err) { next(err); }
}

function getContactInfo(req, res, next) {
  try {
    const row = get('SELECT * FROM contact_info WHERE id = 1') || { email: '', phone: '', address: '' };
    let alertEmail = '';
    try {
      const alertRow = get("SELECT value FROM app_settings WHERE key = 'admin_alert_email'");
      alertEmail = alertRow ? (alertRow.value || '') : '';
    } catch (_) {}
    res.json({ contact: row, alert_email: alertEmail });
  } catch (err) { next(err); }
}

function updateContactInfo(req, res, next) {
  try {
    const email = str(req.body.email, 200);
    const phone = str(req.body.phone, 60);
    const address = str(req.body.address, 400);
    const existing = get('SELECT id FROM contact_info WHERE id = 1');
    if (existing) {
      run("UPDATE contact_info SET email = ?, phone = ?, address = ?, updated_at = datetime('now') WHERE id = 1",
        [email || null, phone || null, address || null]);
    } else {
      run('INSERT INTO contact_info (id, email, phone, address) VALUES (1, ?, ?, ?)',
        [email || null, phone || null, address || null]);
    }
    if (email) {
      try {
        run("INSERT INTO app_settings (key, value) VALUES ('admin_alert_email', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')", [email]);
      } catch (_) {}
    }
    auditService.log(req, 'contact_info.update');
    res.json({ message: 'Contact information updated.' });
  } catch (err) { next(err); }
}

function auditLog(req, res, next) {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);
    const rows = all(
      'SELECT id, actor_id, actor_email, action, target_type, target_id, ip_address, created_at FROM audit_logs ORDER BY created_at DESC LIMIT ?',
      [limit]
    );
    res.json({ logs: rows });
  } catch (err) { next(err); }
}

module.exports = {
  stats,
  listCharity, getCharity, updateCharity, exportCharity,
  listLoans, getLoan, updateLoan, exportLoans,
  getDocument, listUsers,
  listPrograms, createProgram, updateProgram,
  listProducts, createProduct, updateProduct,
  listAnnouncements, createAnnouncement, updateAnnouncement,
  getContactInfo, updateContactInfo, auditLog
};