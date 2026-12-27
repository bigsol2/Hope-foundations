/* ============================================================
   routes/auth.routes.js
   ============================================================ */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/auth.controller');
const { optionalAuth } = require('../middleware/auth');
const { loginLimiter, registerLimiter, forgotLimiter } = require('../middleware/rateLimit');
const { sanitizeBody } = require('../middleware/validate');

router.post('/send-code', registerLimiter, sanitizeBody, ctrl.sendCode);
router.post('/verify-code', registerLimiter, sanitizeBody, ctrl.verifyCode);
router.post('/create-account', registerLimiter, sanitizeBody, ctrl.createAccount);
router.post('/register', registerLimiter, sanitizeBody, ctrl.createAccount);
router.post('/login', loginLimiter, sanitizeBody, ctrl.login);
router.post('/logout', ctrl.logout);
router.get('/me', optionalAuth, ctrl.me);
router.post('/forgot-password', forgotLimiter, sanitizeBody, ctrl.forgotPassword);
router.post('/reset-password', sanitizeBody, ctrl.resetPassword);

module.exports = router;