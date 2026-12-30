/* ============================================================
   routes/admin.routes.js
   Every admin endpoint uses the SAME passcode-or-admin check
   so ALL sidebar tabs load without "Authentication required."
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/admin.controller');
const chat = require('../controllers/chat.controller');
const { allowPasscodeOrAdmin } = require('../middleware/adminPasscode');
const { sanitizeBody } = require('../middleware/validate');

/* Apply the passcode-or-admin check to EVERY route in this file.
   This is the single place admin access is enforced. */
router.use(allowPasscodeOrAdmin);

/* ---------- Stats / Overview ---------- */
router.get('/stats', ctrl.stats);

/* ---------- Charity Applications ---------- */
router.get('/charity-applications', ctrl.listCharity);
router.get('/charity-applications/export', ctrl.exportCharity);
router.get('/charity-applications/:id', ctrl.getCharity);
router.put('/charity-applications/:id', sanitizeBody, ctrl.updateCharity);

/* ---------- Loan Applications ---------- */
router.get('/loan-applications', ctrl.listLoans);
router.get('/loan-applications/export', ctrl.exportLoans);
router.get('/loan-applications/:id', ctrl.getLoan);
router.put('/loan-applications/:id', sanitizeBody, ctrl.updateLoan);

/* ---------- Documents ---------- */
router.get('/documents/:id', ctrl.getDocument);

/* ---------- Users ---------- */
router.get('/users', ctrl.listUsers);

/* ---------- Charity Programs ---------- */
router.get('/charity-programs', ctrl.listPrograms);
router.post('/charity-programs', sanitizeBody, ctrl.createProgram);
router.put('/charity-programs/:id', sanitizeBody, ctrl.updateProgram);

/* ---------- Loan Products ---------- */
router.get('/loan-products', ctrl.listProducts);
router.post('/loan-products', sanitizeBody, ctrl.createProduct);
router.put('/loan-products/:id', sanitizeBody, ctrl.updateProduct);

/* ---------- Announcements ---------- */
router.get('/announcements', ctrl.listAnnouncements);
router.post('/announcements', sanitizeBody, ctrl.createAnnouncement);
router.put('/announcements/:id', sanitizeBody, ctrl.updateAnnouncement);

/* ---------- Contact info ---------- */
router.get('/contact-info', ctrl.getContactInfo);
router.put('/contact-info', sanitizeBody, ctrl.updateContactInfo);

/* ---------- Audit log ---------- */
router.get('/audit-log', ctrl.auditLog);

/* ---------- Live Chat Inbox ---------- */
router.get('/chat/threads', chat.adminListThreads);
router.get('/chat/threads/:threadId', chat.adminGetThread);
router.post('/chat/threads/:threadId/join', chat.adminJoin);
router.post('/chat/threads/:threadId/message', sanitizeBody, chat.adminSendMessage);
router.post('/chat/threads/:threadId/close', chat.adminClose);
router.post('/chat/threads/:threadId/archive', chat.adminArchive);

module.exports = router;