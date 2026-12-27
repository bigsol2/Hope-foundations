/* ============================================================
   middleware/errorHandler.js — Centralized error responses
   ============================================================ */

function errorHandler(err, req, res, next) {
  if (err && err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'File is too large. Maximum size is 10 MB.' });
  if (err && err.code === 'LIMIT_FILE_COUNT') return res.status(413).json({ message: 'Too many files. Maximum is 5.' });
  if (err && err.code === 'LIMIT_UNEXPECTED_FILE') return res.status(400).json({ message: 'Unexpected file upload.' });
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid request body.' });
  
  const status = (err && err.status) || 500;
  const message = (err && err.message) || 'An unexpected error occurred.';
  if (status >= 500) console.error('[error]', err && err.stack ? err.stack : err);
  res.status(status).json({ message });
}

module.exports = errorHandler;