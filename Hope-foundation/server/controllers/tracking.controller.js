/* ============================================================
   controllers/tracking.controller.js
   ============================================================ */

const { get } = require('../database');
const { str } = require('../middleware/validate');

function lookup(req, res, next) {
  try {
    const ref = str(req.params.reference, 60).toUpperCase();
    if (!ref) return res.status(400).json({ message: 'Reference number is required.' });
    
    let row = get('SELECT reference, status, created_at, updated_at FROM charity_applications WHERE UPPER(reference) = ?', [ref]);
    if (row) {
      return res.json({ application: { reference: row.reference, type: 'charity', status: row.status, created_at: row.created_at, updated_at: row.updated_at } });
    }
    
    row = get('SELECT reference, status, created_at, updated_at FROM loan_applications WHERE UPPER(reference) = ?', [ref]);
    if (row) {
      return res.json({ application: { reference: row.reference, type: 'loan', status: row.status, created_at: row.created_at, updated_at: row.updated_at } });
    }
    
    res.status(404).json({ message: 'No application found for that reference number.' });
  } catch (err) { next(err); }
}

module.exports = { lookup };