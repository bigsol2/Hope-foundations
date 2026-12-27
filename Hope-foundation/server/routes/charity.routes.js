/* ============================================================
   routes/charity.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/charity.controller');
const { requireAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { formLimiter } = require('../middleware/rateLimit');
const { sanitizeBody } = require('../middleware/validate');

router.post('/apply', requireAuth, formLimiter, upload.array('documents', 5), sanitizeBody, ctrl.apply);
router.get('/my-applications', requireAuth, ctrl.listMine);

module.exports = router;