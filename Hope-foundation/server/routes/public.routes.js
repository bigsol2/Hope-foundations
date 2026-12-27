/* ============================================================
   routes/public.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const { get, all } = require('../database');

router.get('/announcement', (req, res, next) => {
  try {
    const row = get('SELECT title, body, created_at FROM announcements WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1');
    res.json({ announcement: row || null });
  } catch (err) { next(err); }
});

router.get('/contact', (req, res, next) => {
  try {
    const row = get('SELECT email, phone, address FROM contact_info WHERE id = 1') ||
      { email: '', phone: '', address: '' };
    res.json({ contact: row });
  } catch (err) { next(err); }
});

router.get('/loan-products', (req, res, next) => {
  try {
    const rows = all(
      `SELECT id, name, description, min_amount, max_amount,
              interest_rate_note, repayment_terms, fees_note, eligibility_note
       FROM loan_products WHERE is_active = 1 ORDER BY id ASC`
    );
    res.json({ products: rows });
  } catch (err) { next(err); }
});

router.get('/charity-programs', (req, res, next) => {
  try {
    const rows = all('SELECT id, name, description FROM charity_programs WHERE is_active = 1 ORDER BY id ASC');
    res.json({ programs: rows });
  } catch (err) { next(err); }
});

module.exports = router;