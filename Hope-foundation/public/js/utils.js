/* ============================================================
   utils.js — Shared helpers used by every page
   ============================================================ */

const API = {
  async request(path, options = {}) {
    const opts = {
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
      ...options
    };
    /* If the admin passcode is unlocked, send it on every request */
    try {
      const pass = window.__hofAdminPasscode || sessionStorage.getItem('hof_admin_passcode');
      if (pass) opts.headers['x-admin-passcode'] = pass;
    } catch (_) {}

    if (opts.body && !(opts.body instanceof FormData)) {
      opts.headers['Content-Type'] = 'application/json';
    }

    let res;
    try {
      res = await fetch(path, opts);
    } catch (err) {
      throw new Error('Network error. Please check your connection.');
    }

    let data = null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      try { data = await res.json(); } catch (_) { data = null; }
    }

    if (!res.ok) {
      const msg = (data && (data.message || data.error)) || `Request failed (${res.status})`;
      const e = new Error(msg);
      e.status = res.status;
      e.data = data;
      throw e;
    }
    return data;
  },

  get(path)          { return this.request(path, { method: 'GET' }); },
  post(path, body)   { return this.request(path, { method: 'POST', body: JSON.stringify(body) }); },
  put(path, body)    { return this.request(path, { method: 'PUT', body: JSON.stringify(body) }); },
  del(path)          { return this.request(path, { method: 'DELETE' }); },
  upload(path, fd)   { return this.request(path, { method: 'POST', body: fd }); }
};

function showToast(message, type = 'info', duration = 4000) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.className = 'toast';
  if (type === 'success') toast.classList.add('toast--success');
  if (type === 'error')   toast.classList.add('toast--error');
  toast.textContent = message;
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.classList.remove('is-visible'); }, duration);
}

function setMessage(el, text, type = 'info') {
  if (!el) return;
  el.textContent = text;
  if (!text) { el.innerHTML = ''; return; }
  const colors = { success: 'var(--emerald)', error: 'var(--crimson)', info: 'var(--text-muted)' };
  el.style.color = colors[type] || colors.info;
  el.style.fontSize = 'var(--fs-sm)';
  el.style.fontWeight = '600';
}

function markInvalid(input, invalid) { if (!input) return; input.classList.toggle('is-invalid', !!invalid); }
function clearFormErrors(form) { form.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid')); }
function validateRequired(form) {
  let ok = true;
  form.querySelectorAll('[required]').forEach(el => {
    const empty = (el.type === 'checkbox') ? !el.checked : !el.value.trim();
    if (empty) { markInvalid(el, true); ok = false; } else { markInvalid(el, false); }
  });
  return ok;
}

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function fmtDate(iso) { if (!iso) return '—'; const d = new Date(iso); if (isNaN(d)) return '—'; return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
function fmtDateTime(iso) { if (!iso) return '—'; const d = new Date(iso); if (isNaN(d)) return '—'; return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }

function statusBadge(status) {
  const map = {
    submitted:           { label: 'Submitted',            cls: 'badge--submitted' },
    received:            { label: 'Application Received', cls: 'badge--submitted' },
    under_review:        { label: 'Under Review',         cls: 'badge--review' },
    additional_info:     { label: 'Additional Information Required', cls: 'badge--info' },
    approved:            { label: 'Approved',             cls: 'badge--approved' },
    declined:            { label: 'Declined',             cls: 'badge--declined' },
    disbursement_pending:{ label: 'Disbursement Pending', cls: 'badge--pending' },
    disbursed:           { label: 'Disbursed',            cls: 'badge--disbursed' }
  };
  const info = map[status] || { label: status || 'Unknown', cls: 'badge--submitted' };
  return `<span class="badge ${info.cls}"><span class="badge__dot"></span>${esc(info.label)}</span>`;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}