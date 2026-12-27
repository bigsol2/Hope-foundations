/* ============================================================
   utils.js — Shared helpers used by every page
   - Persistent login helpers (localStorage)
   - Safe 401 handling
   ============================================================ */

const HOF = {
  REMEMBER_KEY: 'hof_remembered',
  LAST_TAB_KEY: 'hof_last_tab',
  LAST_PAGE_KEY: 'hof_last_page',
  ADMIN_PASSCODE_KEY: 'hof_admin_passcode',
  ADMIN_SESSION_KEY: 'hof_admin_unlocked',

  remember(data) {
    try { localStorage.setItem(this.REMEMBER_KEY, JSON.stringify(data)); } catch (_) {}
  },
  remembered() {
    try {
      const raw = localStorage.getItem(this.REMEMBER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  },
  forgetRemembered() {
    try { localStorage.removeItem(this.REMEMBER_KEY); } catch (_) {}
  },

  saveLastTab(tab) {
    try { sessionStorage.setItem(this.LAST_TAB_KEY, tab); } catch (_) {}
  },
  lastTab() {
    try { return sessionStorage.getItem(this.LAST_TAB_KEY) || null; } catch (_) { return null; }
  },

  saveLastPage(page) {
    try { localStorage.setItem(this.LAST_PAGE_KEY, page); } catch (_) {}
  },
  lastPage() {
    try { return localStorage.getItem(this.LAST_PAGE_KEY) || null; } catch (_) { return null; }
  }
};

/* ---------- API wrapper ---------- */

const API = {
  async request(path, options = {}) {
    const opts = {
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
      ...options
    };

    try {
      const pass = window.__hofAdminPasscode || sessionStorage.getItem('hof_admin_passcode');
      if (pass) opts.headers['x-admin-passcode'] = pass;
    } catch (_) {}

    if (opts.body && !(opts.body instanceof FormData)) {
      opts.headers['Content-Type'] = 'application/json';
    }

    let res;
    try { res = await fetch(path, opts); }
    catch (err) { throw new Error('Network error. Please check your connection.'); }

    let data = null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      try { data = await res.json(); } catch (_) { data = null; }
    }

    if (res.status === 401) {
      /* Session truly invalid — clear remembered state but do NOT wipe preferences */
      try { sessionStorage.removeItem('hof_admin_passcode'); } catch (_) {}
      window.__hofAdminUnlocked = false;
      window.__hofAdminPasscode = null;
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

/* ---------- Toast ---------- */

function showToast(message, type = 'info', duration = 4000) {
  let toast = document.querySelector('.toast');
  if (!toast) { toast = document.createElement('div'); toast.className = 'toast'; document.body.appendChild(toast); }
  toast.className = 'toast';
  if (type === 'success') toast.classList.add('toast--success');
  if (type === 'error')   toast.classList.add('toast--error');
  toast.textContent = message;
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.classList.remove('is-visible'); }, duration);
}

/* ---------- Inline message helper ---------- */

function setMessage(el, text, type = 'info') {
  if (!el) return;
  el.textContent = text;
  if (!text) { el.innerHTML = ''; return; }
  const colors = { success: 'var(--emerald)', error: 'var(--crimson)', info: 'var(--text-muted)' };
  el.style.color = colors[type] || colors.info;
  el.style.fontSize = 'var(--fs-sm)';
  el.style.fontWeight = '600';
}

/* ---------- Form helpers ---------- */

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

/* ---------- Escaping & dates ---------- */

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function fmtDate(iso) { if (!iso) return '—'; const d = new Date(iso); if (isNaN(d)) return '—'; return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
function fmtDateTime(iso) { if (!iso) return '—'; const d = new Date(iso); if (isNaN(d)) return '—'; return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }

/* ---------- Status badge ---------- */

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

/* ---------- File helper ---------- */

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ---------- Welcome popup ---------- */

function showWelcomePopup(name) {
  if (document.getElementById('hof-welcome-popup')) return;

  const css = document.createElement('style');
  css.textContent = `
    #hof-welcome-popup { position: fixed; top: 24px; left: 50%; transform: translateX(-50%) translateY(-30px); background: linear-gradient(135deg, #0B1F3A 0%, #16305A 100%); color: #FDFBF7; padding: 24px 32px; border-radius: 20px; box-shadow: 0 24px 60px rgba(11,31,58,0.55); border-top: 4px solid #C8A95E; max-width: calc(100vw - 32px); width: 420px; z-index: 2147483647; opacity: 0; transition: opacity 400ms ease, transform 400ms ease; text-align: center; font-family: 'Inter', -apple-system, sans-serif; }
    #hof-welcome-popup.is-on { opacity: 1; transform: translateX(-50%) translateY(0); }
    #hof-welcome-popup .hof-welcome__eyebrow { font-size: 0.65rem; letter-spacing: 0.22em; text-transform: uppercase; color: #C8A95E; font-weight: 700; margin-bottom: 6px; }
    #hof-welcome-popup .hof-welcome__title { font-family: 'Playfair Display', Georgia, serif; font-size: 1.35rem; font-weight: 700; color: #FDFBF7; margin-bottom: 8px; }
    #hof-welcome-popup .hof-welcome__body { font-size: 0.88rem; line-height: 1.55; color: #C7D0DD; }
    #hof-welcome-popup .hof-welcome__close { margin-top: 14px; padding: 8px 20px; border-radius: 999px; background: #C8A95E; color: #071426; font-weight: 700; font-size: 0.82rem; border: none; cursor: pointer; }
    @media (max-width: 480px) { #hof-welcome-popup { top: 80px; padding: 20px; } #hof-welcome-popup .hof-welcome__title { font-size: 1.15rem; } }
  `;
  document.head.appendChild(css);

  const popup = document.createElement('div');
  popup.id = 'hof-welcome-popup';
  popup.innerHTML = `
    <div class="hof-welcome__eyebrow">Welcome</div>
    <div class="hof-welcome__title">Welcome to Tyler Perry Hope &amp; Foundation${name ? ', ' + esc(name.split(' ')[0]) : ''}!</div>
    <div class="hof-welcome__body">
      Your account is ready. Check your notifications — we've sent you a welcome message. You can now apply for charity assistance or a loan and track everything from your dashboard.
    </div>
    <button class="hof-welcome__close" id="hof-welcome-close">Let's go</button>
  `;
  document.body.appendChild(popup);

  requestAnimationFrame(() => popup.classList.add('is-on'));
  const close = () => { popup.classList.remove('is-on'); setTimeout(() => popup.remove(), 500); };
  popup.querySelector('#hof-welcome-close').addEventListener('click', close);
  setTimeout(close, 7000);
}

/* ---------- Notification bell helper ---------- */

function paintBellBadge(count) {
  const badge = document.getElementById('hof-bell-badge');
  if (!badge) return;
  if (count > 0) {
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.style.display = 'flex';
  } else {
    badge.style.display = 'none';
  }
}