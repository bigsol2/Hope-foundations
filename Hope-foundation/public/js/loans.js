/* ============================================================
   loans.js — Load loan products + submit loan application
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  await loadLoanProducts();
  bindLoanForm();
});

async function loadLoanProducts() {
  const wrap = document.getElementById('loanProducts');
  const select = document.getElementById('loanProduct');
  if (!wrap && !select) return;
  
  try {
    const data = await API.get('/api/public/loan-products');
    const products = data.products || [];
    
    if (wrap) {
      if (!products.length) {
        wrap.innerHTML = `
          <div class="loan-product">
            <div class="loan-product__name">No loan products available yet</div>
            <p class="loan-product__desc">
              Loan products, terms and fees are configured by the administrator.
              Please check back later.
            </p>
          </div>`;
      } else {
        wrap.innerHTML = products.map(p => {
          const lines = [];
          if (p.min_amount || p.max_amount) lines.push(`<strong>Amount range:</strong> ${esc(fmtRange(p.min_amount, p.max_amount))}`);
          if (p.repayment_terms) lines.push(`<strong>Repayment terms:</strong> ${esc(p.repayment_terms)}`);
          if (p.interest_rate_note) lines.push(`<strong>Interest:</strong> ${esc(p.interest_rate_note)}`);
          if (p.fees_note) lines.push(`<strong>Fees:</strong> ${esc(p.fees_note)}`);
          if (p.eligibility_note) lines.push(`<strong>Eligibility:</strong> ${esc(p.eligibility_note)}`);
          return `
            <div class="loan-product">
              <div class="loan-product__name">${esc(p.name)}</div>
              <p class="loan-product__desc">${esc(p.description || '')}</p>
              <div class="loan-product__meta">${lines.join('<br>') || 'Terms to be configured.'}</div>
            </div>`;
        }).join('');
      }
    }
    
    if (select) {
      select.innerHTML = '<option value="">Select a loan product…</option>' +
        products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    }
  } catch (err) {
    if (wrap) {
      wrap.innerHTML = `<div class="loan-product">
        <div class="loan-product__name">Could not load loan products</div>
        <p class="loan-product__desc">${esc(err.message)}</p>
      </div>`;
    }
  }
}

function fmtRange(min, max) {
  if (min && max) return `${min} – ${max}`;
  if (min) return `from ${min}`;
  if (max) return `up to ${max}`;
  return '';
}

function bindLoanForm() {
  const form = document.getElementById('loanForm');
  if (!form) return;
  
  const btn = document.getElementById('loanSubmitBtn');
  const msg = document.getElementById('loanFormMessage');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors(form);
    
    if (!validateRequired(form)) { setMessage(msg, 'Please fill in all required fields.', 'error'); return; }
    
    const privacyOk = document.getElementById('loanPrivacy').checked;
    const accurateOk = document.getElementById('loanAccurate').checked;
    if (!privacyOk || !accurateOk) { setMessage(msg, 'Please accept the consent and declaration.', 'error'); return; }
    
    const email = document.getElementById('loanEmail').value.trim();
    if (!/\S+@\S+\.\S+/.test(email)) {
      markInvalid(document.getElementById('loanEmail'), true);
      setMessage(msg, 'Please enter a valid email.', 'error');
      return;
    }
    
    const fd = new FormData();
    fd.append('full_name', document.getElementById('loanFullName').value.trim());
    fd.append('email', email);
    fd.append('phone', document.getElementById('loanPhone').value.trim());
    fd.append('country', document.getElementById('loanCountry').value.trim());
    fd.append('address', document.getElementById('loanAddress').value.trim());
    fd.append('employment_status', document.getElementById('loanEmployment').value);
    fd.append('income_range', document.getElementById('loanIncome').value);
    fd.append('employment_info', document.getElementById('loanEmploymentInfo').value.trim());
    fd.append('product_id', document.getElementById('loanProduct').value);
    fd.append('amount_requested', document.getElementById('loanAmount').value);
    fd.append('repayment_period', document.getElementById('loanPeriod').value);
    fd.append('purpose', document.getElementById('loanPurpose').value.trim());
    fd.append('specific_loan', document.getElementById('loanSpecific') ? document.getElementById('loanSpecific').value.trim() : '');
    fd.append('privacy_consent', 'true');
    fd.append('accurate_declaration', 'true');
    
    const fileInput = document.getElementById('loanDocuments');
    if (fileInput && fileInput.files.length) {
      const files = Array.from(fileInput.files);
      if (files.length > 5) { setMessage(msg, 'Please upload at most 5 files.', 'error'); return; }
      for (const f of files) {
        if (f.size > 10 * 1024 * 1024) { setMessage(msg, `File "${f.name}" is larger than 10 MB.`, 'error'); return; }
        fd.append('documents', f);
      }
    }
    
    btn.disabled = true;
    btn.textContent = 'Submitting…';
    setMessage(msg, '', 'info');
    
    try {
      const data = await API.upload('/api/loans/apply', fd);
      const ref = data.reference || '';
      setMessage(msg,
        `Loan application submitted. Your reference number is ${ref}. Please keep it safe — you can use it to track your application.`,
        'success'
      );
      form.reset();
      showToast('Loan application submitted successfully.', 'success');
      
      const box = document.getElementById('loanFormMessage');
      if (box) {
        const a = document.createElement('a');
        a.href = './tracking.html?ref=' + encodeURIComponent(ref);
        a.textContent = 'Track this application →';
        a.style.display = 'inline-block';
        a.style.marginTop = '8px';
        a.style.fontWeight = '600';
        a.style.color = 'var(--gold-dark)';
        box.appendChild(document.createElement('br'));
        box.appendChild(a);
      }
    } catch (err) {
      setMessage(msg, err.message || 'Submission failed. Please try again.', 'error');
      if (err.status === 401) {
        setMessage(msg, 'You need to be logged in to submit an application. Redirecting…', 'error');
        setTimeout(() => window.location.href = './login.html', 1500);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit Loan Application';
    }
  });
}