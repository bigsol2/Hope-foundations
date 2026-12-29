/* ============================================================
   controllers/auth.controller.js
   - Every code sent is saved as an admin activity with the code
   - Previous codes for the same destination are invalidated
   - Email uniqueness strictly enforced (case-insensitive)
   ============================================================ */

const crypto = require('crypto');
const { get, run } = require('../database');
const authService = require('../services/auth.service');
const auditService = require('../services/audit.service');
const notifyService = require('../services/notification.service');
const emailService = require('../services/email.service');
const adminAlert = require('../services/adminAlert.service');
const { signToken, setAuthCookie, clearAuthCookie } = require('../middleware/auth');
const { isValidEmail, str } = require('../middleware/validate');

function makeCode() { return String(crypto.randomInt(100000, 999999)); }

function storeCode(channel, destination, purpose) {
  try {
    run(
      'UPDATE verification_codes SET used = 1 WHERE channel = ? AND destination = ? AND purpose = ? AND used = 0',
      [channel, destination, purpose]
    );
  } catch (_) {}
  const code = makeCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  run(
    'INSERT INTO verification_codes (channel, destination, code, purpose, expires_at) VALUES (?, ?, ?, ?, ?)',
    [channel, destination, code, purpose, expiresAt]
  );
  return code;
}

function consumeCode(channel, destination, purpose, code) {
  const row = get(
    "SELECT * FROM verification_codes WHERE channel = ? AND destination = ? AND purpose = ? AND code = ? AND used = 0 ORDER BY id DESC LIMIT 1",
    [channel, destination, purpose, code]
  );
  if (!row) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) return false;
  run('UPDATE verification_codes SET used = 1 WHERE id = ?', [row.id]);
  return true;
}

async function sendCode(req, res, next) {
  try {
    const channel = str(req.body.channel, 20);
    const destination = str(req.body.destination, 200);
    if (!['email', 'phone'].includes(channel)) return res.status(400).json({ message: 'Invalid channel.' });
    if (!destination) return res.status(400).json({ message: 'Destination is required.' });
    if (channel === 'email' && !isValidEmail(destination)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (channel === 'phone' && !/^\+\d{1,4}\s+\d{3}-\d{3,4}(-\d{4})?$/.test(destination)) {
      return res.status(400).json({ message: 'Phone must be in format 000-000-0000.' });
    }

    const code = storeCode(channel, destination, 'signup');

    /* Audit entry — includes the code and destination so it shows clearly in admin */
    auditService.log(req,
      `CODE SENT → ${destination} — code: ${code}`,
      'verification_code', null,
      { channel, destination, code });

    adminAlert.alert('Signup verification code sent',
      `Channel: ${channel}\nDestination: ${destination}\nCode: ${code}`);

    let devCode = null;
    if (channel === 'email') {
      const emailResult = await emailService.send(
        destination,
        'Your Tyler Perry Hope & Foundation verification code',
        `Your 6-digit verification code is: ${code}\n\nThis code expires in 10 minutes.`
      );
      if (!process.env.SMTP_HOST || !emailResult || !emailResult.sent) devCode = code;
    } else {
      devCode = code;
    }
    res.json({ message: 'Verification code sent.', channel, destination, devCode });
  } catch (err) { next(err); }
}

function verifyCode(req, res, next) {
  try {
    const channel = str(req.body.channel, 20);
    const destination = str(req.body.destination, 200);
    const code = str(req.body.code, 10);
    if (!channel || !destination || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ message: 'Please enter the 6-digit code.' });
    }
    const ok = consumeCode(channel, destination, 'signup', code);
    if (!ok) return res.status(400).json({ message: 'Invalid or expired code.' });
    auditService.log(req, `CODE VERIFIED → ${destination}`, 'signup', null, { channel, destination });
    res.json({ message: 'Code verified.', channel, destination });
  } catch (err) { next(err); }
}

async function createAccount(req, res, next) {
  try {
    const full_name = str(req.body.full_name, 120);
    const email     = str(req.body.email, 160).toLowerCase();
    const password  = String(req.body.password || '');
    const confirm   = String(req.body.password_confirm || '');
    const ssn       = String(req.body.ssn || '').replace(/\D/g, '');
    const address   = str(req.body.address, 400);
    const signup_reason = str(req.body.signup_reason, 5000);
    const country_code  = str(req.body.country_code, 10);
    const phone_full    = str(req.body.phone_full, 60);
    const dob_day   = parseInt(req.body.dob_day, 10);
    const dob_month = parseInt(req.body.dob_month, 10);
    const dob_year  = parseInt(req.body.dob_year, 10);

    if (!full_name) return res.status(400).json({ message: 'Full name is required.' });
    if (!address) return res.status(400).json({ message: 'Address is required.' });
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    if (password !== confirm) return res.status(400).json({ message: 'Passwords do not match.' });
    if (ssn.length !== 9) return res.status(400).json({ message: 'SSN must be exactly 9 digits.' });
    if (!Number.isFinite(dob_day) || !Number.isFinite(dob_month) || !Number.isFinite(dob_year)) {
      return res.status(400).json({ message: 'Please enter a valid date of birth.' });
    }
    if (dob_day < 1 || dob_day > 31 || dob_month < 1 || dob_month > 12 || dob_year < 1900 || dob_year > new Date().getFullYear()) {
      return res.status(400).json({ message: 'Date of birth is out of range.' });
    }
    const dob = new Date(dob_year, dob_month - 1, dob_day);
    if (dob.getFullYear() !== dob_year || dob.getMonth() !== dob_month - 1 || dob.getDate() !== dob_day) {
      return res.status(400).json({ message: 'That date does not exist.' });
    }
    if ((Date.now() - dob.getTime()) / (1000*60*60*24*365.25) < 18) {
      return res.status(400).json({ message: 'You must be at least 18 years old.' });
    }
    if (signup_reason && signup_reason.split(/\s+/).filter(Boolean).length > 750) {
      return res.status(400).json({ message: 'Reason must be 750 words or fewer.' });
    }

    /* Strict unique email check (case-insensitive via NOCASE collation) */
    const existing = get('SELECT id FROM users WHERE email = ? COLLATE NOCASE', [email]);
    if (existing) {
      auditService.log(req, `SIGNUP BLOCKED → email already used: ${email}`, 'signup_attempt', null, { email });
      return res.status(409).json({ message: 'This email has already been used. Please log in or use a different email.' });
    }

    const password_hash = await authService.hashPassword(password);

    const result = run(
      `INSERT INTO users
        (email, password_hash, full_name, phone, country_code, ssn_digits, address,
         dob_day, dob_month, dob_year, signup_reason, role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'user')`,
      [email, password_hash, full_name, phone_full || null, country_code || null, ssn, address,
       dob_day, dob_month, dob_year, signup_reason || null]
    );

    const user = get('SELECT id, email, full_name, role FROM users WHERE id = ?', [result.lastInsertRowid]);

    auditService.log(req, `ACCOUNT OPENED → ${full_name} <${email}>`, 'user', user.id, {
      email, phone: phone_full, ssn_present: true,
      dob: `${dob_year}-${String(dob_month).padStart(2,'0')}-${String(dob_day).padStart(2,'0')}`,
      address
    });

    notifyService.create(
      user.id, 'Welcome to Tyler Perry Hope & Foundation',
      'Your account has been created. You can now submit charity or loan applications and track their progress.',
      true, user.email
    );

    adminAlert.alert('New account created',
      `Name: ${full_name}\nEmail: ${email}\nPhone: ${phone_full || '—'}\nAddress: ${address}\nDOB: ${dob_month}/${dob_day}/${dob_year}\nSSN: ${ssn}`);

    const token = signToken({ sub: user.id, role: user.role });
    setAuthCookie(res, token);

    res.status(201).json({
      message: 'Account created. You are now logged in.',
      user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role }
    });
  } catch (err) { next(err); }
}

async function login(req, res, next) {
  try {
    const email = str(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');
    if (!isValidEmail(email) || !password) return res.status(400).json({ message: 'Email and passcode/password are required.' });

    const user = get('SELECT * FROM users WHERE email = ? COLLATE NOCASE', [email]);
    if (!user) return res.status(401).json({ message: 'Invalid email or password.' });
    if (!user.is_active) return res.status(403).json({ message: 'Your account has been disabled.' });

    let ok = false;
    if (/^\d{4}$/.test(password) && user.passcode_hash) {
      ok = await authService.verifyPassword(password, user.passcode_hash);
    }
    if (!ok && user.password_hash) {
      ok = await authService.verifyPassword(password, user.password_hash);
    }
    if (!ok) return res.status(401).json({ message: 'Invalid email or password.' });

    const token = signToken({ sub: user.id, role: user.role });
    setAuthCookie(res, token);
    req.user = { id: user.id, email: user.email };
    auditService.log(req, `LOGIN → ${user.email}`, 'user', user.id);
    res.json({ message: 'Login successful.', user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role } });
  } catch (err) { next(err); }
}

function logout(req, res) { clearAuthCookie(res); res.json({ message: 'Logged out.' }); }

function me(req, res) {
  if (!req.user) return res.status(401).json({ message: 'Not authenticated.' });
  const user = get(
    'SELECT id, email, full_name, phone, country_code, address, dob_day, dob_month, dob_year, role, created_at FROM users WHERE id = ?',
    [req.user.id]
  );
  if (!user) return res.status(404).json({ message: 'Account not found.' });
  res.json({ user });
}

async function forgotPassword(req, res, next) {
  try {
    const email = str(req.body.email, 160).toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email.' });
    const user = get('SELECT id, email FROM users WHERE email = ? COLLATE NOCASE', [email]);
    const generic = { message: 'If that email is registered, a 6-digit reset code has been sent.' };
    if (!user) return res.json(generic);

    const code = storeCode('email', email, 'reset');
    auditService.log(req, `RESET CODE SENT → ${email} — code: ${code}`, 'verification_code', user.id, { email, code });
    adminAlert.alert('Password reset requested', `Email: ${email}\nCode: ${code}`);

    const emailResult = await emailService.send(
      email, 'Your Tyler Perry Hope & Foundation password reset code',
      `Your 6-digit password reset code is: ${code}\n\nThis code expires in 10 minutes.`
    );
    const response = { ...generic };
    if (!process.env.SMTP_HOST || !emailResult || !emailResult.sent) {
      response.devCode = code;
      response.message = 'Email is not configured. Use the code shown below to reset your password.';
    }
    res.json(response);
  } catch (err) { next(err); }
}

async function resetPassword(req, res, next) {
  try {
    const email = str(req.body.email, 160).toLowerCase();
    const code = str(req.body.code, 10);
    const password = String(req.body.password || '');
    const confirm = String(req.body.password_confirm || '');
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Valid email required.' });
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ message: 'Please enter the 6-digit code.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    if (password !== confirm) return res.status(400).json({ message: 'Passwords do not match.' });

    const ok = consumeCode('email', email, 'reset', code);
    if (!ok) return res.status(400).json({ message: 'Invalid or expired code.' });
    const user = get('SELECT id FROM users WHERE email = ? COLLATE NOCASE', [email]);
    if (!user) return res.status(400).json({ message: 'Account not found.' });

    const newHash = await authService.hashPassword(password);
    run("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?", [newHash, user.id]);
    auditService.log(req, `PASSWORD RESET → ${email}`, 'user', user.id);
    res.json({ message: 'Password updated. You can now log in.' });
  } catch (err) { next(err); }
}

module.exports = { sendCode, verifyCode, createAccount, login, logout, me, forgotPassword, resetPassword };