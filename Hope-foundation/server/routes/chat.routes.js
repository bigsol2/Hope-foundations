/* ============================================================
   routes/chat.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/chat.controller');
const { optionalAuth } = require('../middleware/auth');
const { sanitizeBody } = require('../middleware/validate');
const { rateLimit } = require('../middleware/rateLimit');

const chatLimiter = rateLimit({ windowMs: 60_000, max: 60, message: 'Please slow down.' });

router.post('/start', chatLimiter, optionalAuth, sanitizeBody, ctrl.startThread);
router.get('/thread/:threadId', chatLimiter, ctrl.getThread);
router.post('/thread/:threadId/message', chatLimiter, sanitizeBody, ctrl.postMessage);

module.exports = router;