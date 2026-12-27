/* ============================================================
   services/application.service.js — Reference numbers, status checks
   ============================================================ */

const crypto = require('crypto');
const { get } = require('../database');

function makeReference(kind) {
  const prefix = kind === 'charity' ? 'HO-CHAR' : 'HO-LOAN';
  const yyyymmdd = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${yyyymmdd}-${rand}`;
}

function generateUniqueReference(kind) {
  let ref;
  let tries = 0;
  while (tries < 5) {
    ref = makeReference(kind);
    const table = kind === 'charity' ? 'charity_applications' : 'loan_applications';
    const row = get(`SELECT 1 FROM ${table} WHERE reference = ?`, [ref]);
    if (!row) return ref;
    tries++;
  }
  const rand = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `${kind === 'charity' ? 'HO-CHAR' : 'HO-LOAN'}-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${rand}`;
}

const CHARITY_STATUSES = ['submitted', 'under_review', 'additional_info', 'approved', 'declined'];
const LOAN_STATUSES = ['received', 'under_review', 'additional_info', 'approved', 'declined', 'disbursement_pending', 'disbursed'];

module.exports = { makeReference, generateUniqueReference, CHARITY_STATUSES, LOAN_STATUSES };