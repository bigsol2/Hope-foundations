/* ============================================================
   charity.js — Legacy helper. The current charity page handles
   everything inline. This file is kept so the <script> tag
   doesn't 404. It safely does nothing if the new wizard exists.
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  const oldForm = document.getElementById('charityForm');
  if (!oldForm) return; /* new wizard page — nothing to do here */

  const btn = document.getElementById('charitySubmitBtn');
  const msg = document.getElementById('charityFormMessage');

  oldForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors(oldForm);
    if (!validateRequired(oldForm)) { setMessage(msg, 'Please fill in all required fields.', 'error'); return; }

    const privacyOk  = document.getElementById('privacyConsent').checked;
    const accurateOk = document.getElementById('accurateDeclaration').checked;
    if (!privacyOk || !accurateOk) { setMessage(msg, 'Please accept the consent and declaration.', 'error'); return; }

    const fd = new FormData(oldForm);
    btn.disabled = true; btn.textContent = 'Submitting…';
    setMessage(msg, '', 'info');
    try {
      const data = await API.upload('/api/charity/apply', fd);
      setMessage(msg, `Application submitted. Reference: ${data.reference}`, 'success');
      oldForm.reset();
      showToast('Application submitted.', 'success');
    } catch (err) {
      setMessage(msg, err.message || 'Submission failed.', 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Submit Application';
    }
  });
});