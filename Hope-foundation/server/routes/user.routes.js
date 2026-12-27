/* ============================================================
   routes/user.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/user.controller');
const { requireAuth } = require('../middleware/auth');
const { sanitizeBody } = require('../middleware/validate');

router.use(requireAuth);

router.get('/charity-applications', ctrl.listCharity);
router.get('/loan-applications', ctrl.listLoans);
router.get('/notifications', ctrl.listNotifications);
router.post('/notifications/read-all', ctrl.markNotificationsRead);
router.put('/profile', sanitizeBody, ctrl.updateProfile);

module.exports = router;