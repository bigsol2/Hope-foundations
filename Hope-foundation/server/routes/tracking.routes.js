/* ============================================================
   routes/tracking.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/tracking.controller');
const { trackingLimiter } = require('../middleware/rateLimit');

router.get('/:reference', trackingLimiter, ctrl.lookup);

module.exports = router;