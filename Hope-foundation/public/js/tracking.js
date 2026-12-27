/* ============================================================
   tracking.js — Public application tracking by reference number
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('trackingForm');
  if (!form) return;
  
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  if (ref) {
    const input = document.getElementById('trackingRef');
    if (input) input.value = ref;
    lookup(ref);
  }
  
  const btn = document.getElementById('trackingSubmitBtn');
  const result = document.getElementById('trackingResult');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors(form);
    const input = document.getElementById('trackingRef');
    const val = input.value.trim();
    if (!val) { markInvalid(input, true); return; }
    
    btn.disabled = true;
    btn.textContent = 'Checking…';
    result.innerHTML = '';
    try {
      await lookup(val);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Track Application';
    }
  });
});

async function lookup(reference) {
  const result = document.getElementById('trackingResult');
  if (!result) return;
  
  result.innerHTML = '<div class="tracking__card text-muted text-center">Looking up your application…</div>';
  
  try {
    const data = await API.get('/api/tracking/' + encodeURIComponent(reference));
    const app = data.application;
    if (!app) {
      result.innerHTML = '<div class="tracking__card text-muted text-center">No application found for that reference.</div>';
      return;
    }
    
    result.innerHTML = `
      <div class="tracking__card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
          <h3 style="margin:0;font-size:1.15rem;font-family:var(--font-heading);">Application ${esc(app.reference)}</h3>
          ${statusBadge(app.status)}
        </div>
        <dl>
          <div class="tracking__row">
            <dt>Type</dt>
            <dd>${app.type === 'charity' ? 'Charity Assistance' : 'Loan Application'}</dd>
          </div>
          <div class="tracking__row">
            <dt>Submitted</dt>
            <dd>${fmtDateTime(app.created_at)}</dd>
          </div>
          <div class="tracking__row">
            <dt>Last updated</dt>
            <dd>${fmtDateTime(app.updated_at)}</dd>
          </div>
        </dl>
        <p class="text-muted mt-4" style="font-size:var(--fs-xs);line-height:1.7;">
          This page shows only the current status. For full details, please log in to your dashboard.
        </p>
      </div>`;
  } catch (err) {
    result.innerHTML = `<div class="tracking__card" style="color:var(--crimson);">
      ${esc(err.message || 'Could not find that application.')}
    </div>`;
  }
}