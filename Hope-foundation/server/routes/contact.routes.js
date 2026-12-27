/* ============================================================
   routes/contact.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/contact.controller');
const { formLimiter } = require('../middleware/rateLimit');
const { sanitizeBody } = require('../middleware/validate');

router.post('/', formLimiter, sanitizeBody, ctrl.submit);

module.exports = router;