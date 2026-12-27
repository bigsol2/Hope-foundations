/* ============================================================
   services/export.service.js — CSV export for admin
   ============================================================ */

function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = String(v).replace(/"/g, '""');
  return /[",\n\r]/.test(s) ? `"${s}"` : s;
}

function toCSV(rows, columns) {
  const header = columns.map(c => csvEscape(c.label)).join(',');
  const body = rows.map(r => columns.map(c => csvEscape(c.value(r))).join(',')).join('\r\n');
  return header + '\r\n' + body;
}

module.exports = { toCSV };