/* ============================================================
   controllers/contact.controller.js
   ============================================================ */

const { str, isValidEmail } = require('../middleware/validate');
const emailService = require('../services/email.service');
const auditService = require('../services/audit.service');
const adminAlert = require('../services/adminAlert.service');

async function submit(req, res, next) {
  try {
    const name = str(req.body.name, 120);
    const email = str(req.body.email, 160).toLowerCase();
    const subject = str(req.body.subject, 200);
    const message = str(req.body.message, 4000);
    
    if (!name) return res.status(400).json({ message: 'Name is required.' });
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Valid email is required.' });
    if (!subject) return res.status(400).json({ message: 'Subject is required.' });
    if (!message) return res.status(400).json({ message: 'Message is required.' });
    
    auditService.log(req, 'contact.submit', null, null, { name, email, subject });
    adminAlert.alert(`Contact form: ${subject}`, `From: ${name} <${email}>\n\n${message}`);
    
    if (process.env.SMTP_HOST && process.env.CONTACT_TO) {
      emailService.send(process.env.CONTACT_TO, `[Contact Form] ${subject}`, `From: ${name} <${email}>\n\n${message}`).catch(() => {});
    }
    
    res.json({ message: 'Thank you. Your message has been received and we will respond as soon as possible.' });
  } catch (err) { next(err); }
}

module.exports = { submit };