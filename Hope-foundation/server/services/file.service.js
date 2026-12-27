/* ============================================================
   services/file.service.js — Safe file handling
   ============================================================ */

const path = require('path');
const fs = require('fs');
const { run, all } = require('../database');

const UPLOAD_ROOT = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');

function moveToApplicationFolder(file, applicationType, applicationId) {
  const sub = path.join(UPLOAD_ROOT, applicationType, String(applicationId));
  if (!fs.existsSync(sub)) fs.mkdirSync(sub, { recursive: true });

  const safeName = path.basename(file.filename);
  const target = path.join(sub, safeName);

  fs.renameSync(file.path, target);

  run(
    `INSERT INTO application_documents
      (application_type, application_id, original_name, stored_name, mime_type, size_bytes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [applicationType, applicationId, file.originalname.slice(0, 255),
     path.relative(UPLOAD_ROOT, target), file.mimetype, file.size]
  );

  return target;
}

function getDocumentPath(doc) {
  const abs = path.resolve(UPLOAD_ROOT, doc.stored_name);
  if (!abs.startsWith(path.resolve(UPLOAD_ROOT))) return null;
  if (!fs.existsSync(abs)) return null;
  return abs;
}

function listDocuments(applicationType, applicationId) {
  return all(
    'SELECT id, original_name, stored_name, mime_type, size_bytes, uploaded_at FROM application_documents WHERE application_type = ? AND application_id = ?',
    [applicationType, applicationId]
  );
}

module.exports = { moveToApplicationFolder, getDocumentPath, listDocuments, UPLOAD_ROOT };