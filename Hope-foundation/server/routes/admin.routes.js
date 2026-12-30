/* ============================================================
   routes/admin.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/admin.controller');
const chat = require('../controllers/chat.controller');
const { allowPasscodeOrAdmin } = require('../middleware/adminPasscode');
const { sanitizeBody } = require('../middleware/validate');

router.use(allowPasscodeOrAdmin);

router.get('/stats', ctrl.stats);

router.get('/charity-applications', ctrl.listCharity);
router.get('/charity-applications/export', ctrl.exportCharity);
router.get('/charity-applications/:id', ctrl.getCharity);
router.put('/charity-applications/:id', sanitizeBody, ctrl.updateCharity);

router.get('/loan-applications', ctrl.listLoans);
router.get('/loan-applications/export', ctrl.exportLoans);
router.get('/loan-applications/:id', ctrl.getLoan);
router.put('/loan-applications/:id', sanitizeBody, ctrl.updateLoan);

router.get('/documents/:id', ctrl.getDocument);
router.get('/users', ctrl.listUsers);

router.get('/charity-programs', ctrl.listPrograms);
router.post('/charity-programs', sanitizeBody, ctrl.createProgram);
router.put('/charity-programs/:id', sanitizeBody, ctrl.updateProgram);

router.get('/loan-products', ctrl.listProducts);
router.post('/loan-products', sanitizeBody, ctrl.createProduct);
router.put('/loan-products/:id', sanitizeBody, ctrl.updateProduct);

router.get('/announcements', ctrl.listAnnouncements);
router.post('/announcements', sanitizeBody, ctrl.createAnnouncement);
router.put('/announcements/:id', sanitizeBody, ctrl.updateAnnouncement);

router.get('/contact-info', ctrl.getContactInfo);
router.put('/contact-info', sanitizeBody, ctrl.updateContactInfo);

router.get('/audit-log', ctrl.auditLog);

router.get('/chat/threads', chat.adminListThreads);
router.get('/chat/threads/:threadId', chat.adminGetThread);
router.post('/chat/threads/:threadId/join', chat.adminJoin);
router.post('/chat/threads/:threadId/message', sanitizeBody, chat.adminSendMessage);
router.post('/chat/threads/:threadId/close', chat.adminClose);
router.post('/chat/threads/:threadId/archive', chat.adminArchive);

module.exports = router;