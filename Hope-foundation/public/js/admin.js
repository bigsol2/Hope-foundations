/* ============================================================
   admin.js — Admin dashboard
   - Every picked status (Approved, Declined, Under Review, etc.)
     is displayed with clear colored buttons & accessible feedback
   - Green "Approve" and red "Decline" quick buttons in modal
   - Live Chat Inbox restored (join as live agent, 24h validity)
   ============================================================ */

let adminUser = null;
let currentCharity = [];
let currentLoans = [];
let currentTab = 'overview';
let refreshTimer = null;
let selectedThreadId = null;
let chatPollTimer = null;
let lastAdminSnapshot = null;

document.addEventListener('DOMContentLoaded', async () => {
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', function () {
    try { sessionStorage.removeItem('hof_admin_passcode'); } catch (_) {}
    window.location.href = './login.html';
  });

  document.querySelectorAll('.dash__nav a[data-tab]').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelectorAll('.dash__nav a').forEach(x => x.classList.remove('is-active'));
      a.classList.add('is-active');
      currentTab = a.dataset.tab;
      loadAdminTab(currentTab);
    });
  });

  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });

  function startDashboard() {
    adminUser = { email: 'passcode-admin@local', role: 'superadmin', full_name: 'Administrator' };
    loadAdminTab('overview');
    try {
      API.get('/api/admin/contact-info').then(ci => {
        const chip = document.getElementById('adminEmailChip');
        if (chip) chip.textContent = 'Alert email: ' + (ci.contact && ci.contact.email ? ci.contact.email : 'not set');
      }).catch(() => {});
    } catch (_) {}
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
      if (!document.querySelector('.modal-backdrop.is-open')) loadAdminTab(currentTab, true);
    }, 10000);
    pollAdminLive();
    setInterval(pollAdminLive, 4000);
  }

  if (window.__hofAdminUnlocked === true) { startDashboard(); return; }
  document.addEventListener('hof-admin-unlocked', () => { startDashboard(); }, { once: true });
  try {
    const saved = sessionStorage.getItem('hof_admin_passcode');
    if (saved === '1999' && !window.__hofAdminUnlocked) {
      window.__hofAdminUnlocked = true;
      window.__hofAdminPasscode = saved;
      startDashboard();
    }
  } catch (_) {}
});

/* ---------- Red admin toast ---------- */
function showAdminRedToast(title, body) {
  const existing = document.getElementById('hof-admin-red-toast');
  if (existing) existing.remove();
  const css = document.createElement('style');
  css.textContent = `
    #hof-admin-red-toast { position: fixed; top: 20px; right: 20px; z-index: 2147483647; background: #A4262C; color: #fff; padding: 14px 20px; border-radius: 14px; box-shadow: 0 20px 50px rgba(164,38,44,0.45); border-left: 5px solid #FDFBF7; max-width: 360px; min-width: 260px; font-family: 'Inter', -apple-system, sans-serif; transform: translateX(120%); opacity: 0; transition: transform 350ms ease, opacity 350ms ease; }
    #hof-admin-red-toast.is-on { transform: translateX(0); opacity: 1; }
    #hof-admin-red-toast .hof-rt-title { font-family: 'Playfair Display', serif; font-weight: 700; font-size: 1rem; margin-bottom: 2px; }
    #hof-admin-red-toast .hof-rt-body { font-size: 0.84rem; opacity: 0.95; line-height: 1.45; }
  `;
  if (!document.getElementById('hof-admin-red-toast-css')) { css.id = 'hof-admin-red-toast-css'; document.head.appendChild(css); }
  const el = document.createElement('div');
  el.id = 'hof-admin-red-toast';
  el.innerHTML = `<div class="hof-rt-title">${esc(title)}</div><div class="hof-rt-body">${esc(body)}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-on'));
  setTimeout(() => { el.classList.remove('is-on'); setTimeout(() => el.remove(), 400); }, 5000);
}

async function pollAdminLive() {
  if (typeof API === 'undefined') return;
  try {
    const [stats, chat] = await Promise.all([
      API.get('/api/admin/stats').catch(() => null),
      API.get('/api/admin/chat/threads').catch(() => ({ threads: [] }))
    ]);
    if (!stats) return;
    const snapshot = {
      users: Number(stats.stats.users || 0),
      charity: Number(stats.stats.charity_total || 0),
      loans: Number(stats.stats.loan_total || 0),
      unreadChat: (chat.threads || []).reduce((sum, t) => sum + (t.unread || 0), 0)
    };
    if (lastAdminSnapshot) {
      if (snapshot.users > lastAdminSnapshot.users) showAdminRedToast('New account created', `${snapshot.users - lastAdminSnapshot.users} new user(s)`);
      if (snapshot.charity > lastAdminSnapshot.charity) showAdminRedToast('New charity application', `${snapshot.charity - lastAdminSnapshot.charity} new application(s)`);
      if (snapshot.loans > lastAdminSnapshot.loans) showAdminRedToast('New loan application', `${snapshot.loans - lastAdminSnapshot.loans} new application(s)`);
      if (snapshot.unreadChat > lastAdminSnapshot.unreadChat) showAdminRedToast('New live chat message', 'A user sent a new message');
    }
    lastAdminSnapshot = snapshot;
    const total = snapshot.users + snapshot.charity + snapshot.loans + snapshot.unreadChat;
    if (typeof paintBellBadge === 'function') paintBellBadge(total);
  } catch (_) {}
}

async function loadAdminTab(tab, silent = false) {
  const box = document.getElementById('adminContent');
  if (!box) return;
  if (!silent) box.innerHTML = '<div class="panel"><div class="panel__body text-center text-muted">Loading…</div></div>';
  try {
    if (tab === 'overview')      return await adminOverview(box, silent);
    if (tab === 'users')         return await adminUsers(box, silent);
    if (tab === 'charity')       return await adminCharity(box, silent);
    if (tab === 'loans')         return await adminLoans(box, silent);
    if (tab === 'chat')          return await adminChat(box, silent);
    if (tab === 'programs')      return await adminPrograms(box, silent);
    if (tab === 'products')      return await adminProducts(box, silent);
    if (tab === 'announcements') return await adminAnnouncements(box, silent);
    if (tab === 'contactinfo')   return await adminContactInfo(box, silent);
    if (tab === 'audit')         return await adminAudit(box, silent);
  } catch (err) {
    if (!silent) box.innerHTML = `<div class="panel"><div class="panel__body text-center" style="color:var(--crimson);">${esc(err.message)}</div></div>`;
  }
  const chip = document.getElementById('lastRefreshChip');
  if (chip) chip.textContent = 'Refreshed ' + new Date().toLocaleTimeString();
}

/* ---------- Overview ---------- */
async function adminOverview(box) {
  const [stats, logs, users, programs, products] = await Promise.all([
    API.get('/api/admin/stats'),
    API.get('/api/admin/audit-log?limit=20'),
    API.get('/api/admin/users'),
    API.get('/api/admin/charity-programs').catch(() => ({ programs: [] })),
    API.get('/api/admin/loan-products').catch(() => ({ products: [] }))
  ]);
  const s = stats.stats || {};
  const recentLogs = logs.logs || [];
  const recentUsers = (users.users || []).slice(0, 6);
  const numUsers = Number(s.users || 0);
  const numCharityTotal = Number(s.charity_total || 0);
  const numLoanTotal = Number(s.loan_total || 0);
  const numApproved = Number(s.charity_approved || 0) + Number(s.loan_approved || 0);
  const numPrograms = (programs.programs || []).filter(p => p.is_active).length;
  const numProducts = (products.products || []).filter(p => p.is_active).length;

  box.innerHTML = `
    <div class="admin-stats">
      <div class="admin-stat"><div class="admin-stat__label">Total Users</div><div class="admin-stat__value">${numUsers}</div><div class="admin-stat__note">Registered accounts</div></div>
      <div class="admin-stat"><div class="admin-stat__label">Charity Applications</div><div class="admin-stat__value">${numCharityTotal}</div><div class="admin-stat__note">${Number(s.charity_pending || 0)} awaiting review</div></div>
      <div class="admin-stat"><div class="admin-stat__label">Loan Applications</div><div class="admin-stat__value">${numLoanTotal}</div><div class="admin-stat__note">${Number(s.loan_pending || 0)} awaiting review</div></div>
      <div class="admin-stat"><div class="admin-stat__label">Approved</div><div class="admin-stat__value">${numApproved}</div><div class="admin-stat__note">Across both programs</div></div>
    </div>
    <div class="admin-stats" style="margin-top:-8px;">
      <div class="admin-stat"><div class="admin-stat__label">Charity Programs</div><div class="admin-stat__value">${numPrograms}</div><div class="admin-stat__note">Active programs</div></div>
      <div class="admin-stat"><div class="admin-stat__label">Loan Products</div><div class="admin-stat__value">${numProducts}</div><div class="admin-stat__note">Active products</div></div>
      <div class="admin-stat"><div class="admin-stat__label">Charity Pending</div><div class="admin-stat__value">${Number(s.charity_pending || 0)}</div><div class="admin-stat__note">Submitted or under review</div></div>
      <div class="admin-stat"><div class="admin-stat__label">Loans Pending</div><div class="admin-stat__value">${Number(s.loan_pending || 0)}</div><div class="admin-stat__note">Received or under review</div></div>
    </div>
    <div class="panel">
      <div class="panel__header">
        <div class="panel__title">Latest activity</div>
        <button class="btn btn--outline btn--sm" id="openAuditBtn">Open full audit log</button>
      </div>
      <div class="panel__body panel__body--flush">
        ${recentLogs.length ? recentLogs.map((l, idx) => `
          <div class="alert-row admin-activity-row" data-idx="${idx}" style="cursor:pointer;"
               data-target="${esc(l.target_type || '')}" data-target-id="${esc(l.target_id || '')}">
            <div>
              <div class="alert-row__action">${esc(l.action)}</div>
              <div class="alert-row__actor">${esc(l.actor_email || 'visitor')}${l.target_type ? ' → ' + esc(l.target_type) + ' #' + esc(l.target_id || '') : ''}</div>
            </div>
            <div class="alert-row__time">${fmtDateTime(l.created_at)}</div>
          </div>`).join('') : '<div class="table__empty">No activity yet.</div>'}
      </div>
    </div>
    <div class="panel">
      <div class="panel__header"><div class="panel__title">Recent signups</div></div>
      <div class="panel__body">
        <div class="user-grid">
          ${recentUsers.length ? recentUsers.map(u => `
            <div class="user-card admin-user-card" data-user-id="${u.id}" style="cursor:pointer;">
              <div class="user-card__badge">${esc(u.role)}</div>
              <div class="user-card__name">${esc(u.full_name || '—')}</div>
              <div class="user-card__email">${esc(u.email)}</div>
              <div class="user-card__row"><strong>Joined</strong> ${fmtDate(u.created_at)}</div>
              <div class="user-card__row"><strong>Phone</strong> ${esc(u.phone || '—')}</div>
            </div>`).join('') : '<div class="table__empty">No users yet.</div>'}
        </div>
      </div>
    </div>`;

  const auditBtn = document.getElementById('openAuditBtn');
  if (auditBtn) auditBtn.addEventListener('click', () => {
    document.querySelectorAll('.dash__nav a').forEach(x => x.classList.remove('is-active'));
    const link = document.querySelector('.dash__nav a[data-tab="audit"]');
    if (link) link.classList.add('is-active');
    currentTab = 'audit';
    loadAdminTab('audit');
  });

  box.querySelectorAll('.admin-activity-row').forEach(row => {
    row.addEventListener('click', () => {
      const t = row.dataset.target, id = row.dataset.targetId;
      if (t === 'charity_application' && id) openApplication('charity', id);
      else if (t === 'loan_application' && id) openApplication('loan', id);
      else if (t === 'user' && id) openUserProfile(id);
      else { currentTab = 'audit'; loadAdminTab('audit'); }
    });
  });
  box.querySelectorAll('.admin-user-card').forEach(card => {
    card.addEventListener('click', () => openUserProfile(card.dataset.userId));
  });
}

/* ---------- User Profile ---------- */
async function openUserProfile(userId) {
  const modalTitle = document.getElementById('modalTitle');
  const modalBody  = document.getElementById('modalBody');
  const modalFoot  = document.getElementById('modalFooter');
  modalTitle.textContent = 'User Profile';
  modalBody.innerHTML = '<div class="text-muted text-center">Loading…</div>';
  modalFoot.innerHTML = '';
  document.getElementById('modalBackdrop').classList.add('is-open');
  try {
    const [users, charity, loans] = await Promise.all([
      API.get('/api/admin/users'),
      API.get('/api/admin/charity-applications'),
      API.get('/api/admin/loan-applications')
    ]);
    const u = (users.users || []).find(x => String(x.id) === String(userId));
    if (!u) { modalBody.innerHTML = '<div style="color:var(--crimson);">User not found.</div>'; return; }
    const userCharity = (charity.applications || []).filter(a => (a.email || '').toLowerCase() === (u.email || '').toLowerCase());
    const userLoans   = (loans.applications || []).filter(a => (a.email || '').toLowerCase() === (u.email || '').toLowerCase());
    modalBody.innerHTML = `
      <dl class="detail-grid">
        <dt>User ID</dt><dd>#${u.id}</dd>
        <dt>Full name</dt><dd>${esc(u.full_name || '—')}</dd>
        <dt>Email</dt><dd>${esc(u.email || '—')}</dd>
        <dt>Phone</dt><dd>${esc(u.phone || '—')}</dd>
        <dt>Country</dt><dd>${esc(u.country || u.country_code || '—')}</dd>
        <dt>Address</dt><dd>${esc(u.address || '—')}</dd>
        <dt>DOB</dt><dd>${u.dob_day ? String(u.dob_day).padStart(2,'0') + '/' + String(u.dob_month).padStart(2,'0') + '/' + u.dob_year : '—'}</dd>
        <dt>SSN</dt><dd>${u.ssn_digits ? '•••-••-' + String(u.ssn_digits).slice(-4) : '—'}</dd>
        <dt>Role</dt><dd>${esc(u.role)}</dd>
        <dt>Joined</dt><dd>${fmtDateTime(u.created_at)}</dd>
      </dl>
      <div class="detail-section-title">Charity Applications (${userCharity.length})</div>
      ${userCharity.length ? `<div class="doc-list">${userCharity.map(a => `
        <div class="doc-item">
          <span class="doc-item__name">${esc(a.reference)} — ${esc(a.assistance_type || '—')}</span>
          <span class="doc-item__size">${statusBadge(a.status)}</span>
          <button class="btn btn--ghost btn--sm" data-open-charity="${a.id}">Open</button>
        </div>`).join('')}</div>` : '<div class="table__empty">No charity applications.</div>'}
      <div class="detail-section-title">Loan Applications (${userLoans.length})</div>
      ${userLoans.length ? `<div class="doc-list">${userLoans.map(a => `
        <div class="doc-item">
          <span class="doc-item__name">${esc(a.reference)} — ${esc(a.amount_requested || '—')}</span>
          <span class="doc-item__size">${statusBadge(a.status)}</span>
          <button class="btn btn--ghost btn--sm" data-open-loan="${a.id}">Open</button>
        </div>`).join('')}</div>` : '<div class="table__empty">No loan applications.</div>'}`;
    modalFoot.innerHTML = `<button class="btn btn--outline" id="cancelStatusBtn">Close</button>`;
    document.getElementById('cancelStatusBtn').addEventListener('click', closeModal);
    modalBody.querySelectorAll('[data-open-charity]').forEach(b => b.addEventListener('click', () => openApplication('charity', b.dataset.openCharity)));
    modalBody.querySelectorAll('[data-open-loan]').forEach(b => b.addEventListener('click', () => openApplication('loan', b.dataset.openLoan)));
  } catch (err) {
    modalBody.innerHTML = `<div style="color:var(--crimson);">${esc(err.message)}</div>`;
    modalFoot.innerHTML = `<button class="btn btn--outline" id="cancelStatusBtn">Close</button>`;
    document.getElementById('cancelStatusBtn').addEventListener('click', closeModal);
  }
}

/* ---------- Users ---------- */
async function adminUsers(box) {
  const data = await API.get('/api/admin/users');
  const users = data.users || [];
  box.innerHTML = `
    <div class="panel">
      <div class="panel__header"><div class="panel__title">All users &amp; signups (${users.length})</div></div>
      <div class="panel__body">
        ${users.length ? `<div class="user-grid">${users.map(u => `
          <div class="user-card admin-user-card" data-user-id="${u.id}" style="cursor:pointer;">
            <div class="user-card__badge">${esc(u.role)}</div>
            <div class="user-card__name">${esc(u.full_name || '—')}</div>
            <div class="user-card__email">${esc(u.email)}</div>
            <div class="user-card__row"><strong>Phone</strong> ${esc(u.phone || '—')}</div>
            <div class="user-card__row"><strong>Country</strong> ${esc(u.country || u.country_code || '—')}</div>
            <div class="user-card__row"><strong>Address</strong> ${esc(u.address || '—')}</div>
            <div class="user-card__row"><strong>DOB</strong> ${u.dob_day ? String(u.dob_day).padStart(2,'0') + '/' + String(u.dob_month).padStart(2,'0') + '/' + u.dob_year : '—'}</div>
            <div class="user-card__row"><strong>SSN</strong> ${u.ssn_digits ? '•••-••-' + String(u.ssn_digits).slice(-4) : '—'}</div>
            <div class="user-card__row"><strong>Joined</strong> ${fmtDate(u.created_at)}</div>
          </div>`).join('')}</div>` : '<div class="table__empty">No users yet.</div>'}
      </div>
    </div>`;
  box.querySelectorAll('.admin-user-card').forEach(card => card.addEventListener('click', () => openUserProfile(card.dataset.userId)));
}

/* ---------- Charity Applications ---------- */
async function adminCharity(box) {
  const data = await API.get('/api/admin/charity-applications');
  currentCharity = data.applications || [];
  box.innerHTML = `
    <div class="toolbar">
      <input class="toolbar__search" id="charitySearch" placeholder="Search by name, email or reference…">
      <select class="toolbar__select" id="charityStatus">
        <option value="">All statuses</option>
        <option value="submitted">Submitted</option>
        <option value="under_review">Under Review</option>
        <option value="additional_info">Additional Information Required</option>
        <option value="approved">Approved</option>
        <option value="declined">Declined</option>
      </select>
      <button class="btn btn--outline btn--sm" id="charityExportBtn">Export CSV</button>
    </div>
    <div class="panel"><div class="panel__body panel__body--flush" id="charityTableWrap"></div></div>`;
  const render = () => {
    const q = document.getElementById('charitySearch').value.trim().toLowerCase();
    const st = document.getElementById('charityStatus').value;
    const rows = currentCharity.filter(a => {
      const hay = `${a.reference} ${a.full_name} ${a.email}`.toLowerCase();
      return (!q || hay.includes(q)) && (!st || a.status === st);
    });
    document.getElementById('charityTableWrap').innerHTML = rows.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Reference</th><th>Applicant</th><th>Email</th><th>Type</th><th>Status</th><th>Submitted</th><th></th></tr></thead>
        <tbody>${rows.map(a => `
          <tr><td class="table__ref">${esc(a.reference)}</td><td>${esc(a.full_name)}</td>
          <td>${esc(a.email)}</td><td>${esc(a.assistance_type || '—')}</td>
          <td><button class="status-action-btn" data-id="${a.id}" style="${statusButtonStyle(a.status)}">${statusButtonLabel(a.status)}</button></td>
          <td>${fmtDate(a.created_at)}</td>
          <td><button class="btn btn--sm btn--navy" data-id="${a.id}">Review</button></td></tr>`).join('')}</tbody>
      </table></div>` : `<div class="table__empty">No applications match your filters.</div>`;
    document.querySelectorAll('#charityTableWrap button[data-id]').forEach(b => {
      b.addEventListener('click', () => openApplication('charity', b.dataset.id));
    });
  };
  document.getElementById('charitySearch').addEventListener('input', render);
  document.getElementById('charityStatus').addEventListener('change', render);
  document.getElementById('charityExportBtn').addEventListener('click', () => exportCSV('charity'));
  render();
}

/* ---------- Loan Applications ---------- */
async function adminLoans(box) {
  const data = await API.get('/api/admin/loan-applications');
  currentLoans = data.applications || [];
  box.innerHTML = `
    <div class="toolbar">
      <input class="toolbar__search" id="loanSearch" placeholder="Search by name, email or reference…">
      <select class="toolbar__select" id="loanStatus">
        <option value="">All statuses</option>
        <option value="received">Application Received</option>
        <option value="under_review">Under Review</option>
        <option value="additional_info">Additional Information Required</option>
        <option value="approved">Approved</option>
        <option value="declined">Declined</option>
        <option value="disbursement_pending">Disbursement Pending</option>
        <option value="disbursed">Disbursed</option>
      </select>
      <button class="btn btn--outline btn--sm" id="loanExportBtn">Export CSV</button>
    </div>
    <div class="panel"><div class="panel__body panel__body--flush" id="loanTableWrap"></div></div>`;
  const render = () => {
    const q = document.getElementById('loanSearch').value.trim().toLowerCase();
    const st = document.getElementById('loanStatus').value;
    const rows = currentLoans.filter(a => {
      const hay = `${a.reference} ${a.full_name} ${a.email}`.toLowerCase();
      return (!q || hay.includes(q)) && (!st || a.status === st);
    });
    document.getElementById('loanTableWrap').innerHTML = rows.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Reference</th><th>Applicant</th><th>Email</th><th>Amount</th><th>Status</th><th>Submitted</th><th></th></tr></thead>
        <tbody>${rows.map(a => `
          <tr><td class="table__ref">${esc(a.reference)}</td><td>${esc(a.full_name)}</td>
          <td>${esc(a.email)}</td><td>${esc(a.amount_requested || '—')}</td>
          <td><button class="status-action-btn" data-id="${a.id}" style="${statusButtonStyle(a.status)}">${statusButtonLabel(a.status)}</button></td>
          <td>${fmtDate(a.created_at)}</td>
          <td><button class="btn btn--sm btn--navy" data-id="${a.id}">Review</button></td></tr>`).join('')}</tbody>
      </table></div>` : `<div class="table__empty">No applications match your filters.</div>`;
    document.querySelectorAll('#loanTableWrap button[data-id]').forEach(b => {
      b.addEventListener('click', () => openApplication('loan', b.dataset.id));
    });
  };
  document.getElementById('loanSearch').addEventListener('input', render);
  document.getElementById('loanStatus').addEventListener('change', render);
  document.getElementById('loanExportBtn').addEventListener('click', () => exportCSV('loan'));
  render();
}

function statusButtonStyle(status) {
  const base = 'padding:6px 12px;border-radius:999px;font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;border:none;cursor:pointer;';
  if (status === 'approved' || status === 'disbursed') return base + 'background:#0E7C5A;color:#fff;';
  if (status === 'declined') return base + 'background:#A4262C;color:#fff;';
  if (status === 'under_review' || status === 'additional_info' || status === 'disbursement_pending') return base + 'background:#B4791A;color:#fff;';
  return base + 'background:#0B1F3A;color:#fff;';
}
function statusButtonLabel(status) {
  const map = {
    submitted:'Submitted', received:'Received', under_review:'Under Review', additional_info:'Info Needed',
    approved:'✓ Approved', declined:'Declined', disbursement_pending:'Disbursement Pending', disbursed:'✓ Disbursed'
  };
  return map[status] || status || 'Unknown';
}

/* ---------- Application Detail Modal ---------- */
async function openApplication(kind, id) {
  const modalTitle = document.getElementById('modalTitle');
  const modalBody  = document.getElementById('modalBody');
  const modalFoot  = document.getElementById('modalFooter');
  modalTitle.textContent = kind === 'charity' ? 'Charity Application' : 'Loan Application';
  modalBody.innerHTML = '<div class="text-muted text-center">Loading…</div>';
  modalFoot.innerHTML = '';
  document.getElementById('modalBackdrop').classList.add('is-open');
  try {
    const data = await API.get(`/api/admin/${kind}-applications/${id}`);
    const a = data.application;
    const docs = data.documents || [];
    const fields = kind === 'charity' ? [
      ['Reference', a.reference], ['Status', null], ['Full name', a.full_name], ['Email', a.email],
      ['Phone', a.phone], ['Country', a.country], ['State / region', a.state_region], ['Address', a.address],
      ['Assistance type', a.assistance_type], ['Amount requested', a.amount_requested],
      ['Household size', a.household_size], ['Employment status', a.employment_status],
      ['Submitted', fmtDateTime(a.created_at)], ['Last updated', fmtDateTime(a.updated_at)],
      ['Circumstances', a.circumstances], ['Reason needed', a.reason_needed],
      ['Expected improvement', a.expected_improvement], ['Admin notes', a.admin_notes || '']
    ] : [
      ['Reference', a.reference], ['Status', null], ['Full name', a.full_name], ['Email', a.email],
      ['Phone', a.phone], ['Country', a.country], ['Address', a.address],
      ['Employment status', a.employment_status], ['Income range', a.income_range],
      ['Employment info', a.employment_info], ['Loan amount', a.amount_requested],
      ['Repayment period', a.repayment_period], ['Purpose', a.purpose], ['Specific loan', a.specific_loan || '—'],
      ['Submitted', fmtDateTime(a.created_at)], ['Last updated', fmtDateTime(a.updated_at)], ['Admin notes', a.admin_notes || '']
    ];

    modalBody.innerHTML = `
      <div id="bigStatusBar" style="margin-bottom:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <button type="button" id="bigStatusBtn" style="${statusButtonStyle(a.status)}font-size:0.9rem;padding:10px 18px;cursor:default;">
          ${statusButtonLabel(a.status)}
        </button>
        <span style="font-size:0.82rem;color:#5C6B80;">Current status — pick an action below</span>
      </div>
      <dl class="detail-grid">
        ${fields.map(([k, v]) => k === 'Status'
          ? `<dt>${esc(k)}</dt><dd>${statusBadge(a.status)}</dd>`
          : `<dt>${esc(k)}</dt><dd>${v ? esc(String(v)) : '—'}</dd>`).join('')}
      </dl>
      ${docs.length ? `<div class="detail-section-title">Documents</div><div class="doc-list">${docs.map(d => `
        <div class="doc-item"><span class="doc-item__name">${esc(d.original_name)}</span>
        <span class="doc-item__size">${(d.size_bytes/1024).toFixed(1)} KB</span>
        <a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="/api/admin/documents/${d.id}">Open</a></div>`).join('')}</div>` : ''}
      <div class="detail-section-title">Update status</div>
      <div class="form__row" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" class="btn btn--sm" id="quickApproveBtn" style="background:#0E7C5A;color:#fff;font-weight:700;padding:10px 18px;">✓ Approve</button>
        <button type="button" class="btn btn--sm" id="quickDeclineBtn" style="background:#A4262C;color:#fff;font-weight:700;padding:10px 18px;">Decline</button>
        <button type="button" class="btn btn--sm" id="quickReviewBtn" style="background:#B4791A;color:#fff;font-weight:700;padding:10px 18px;">Under Review</button>
      </div>
      <div class="form__row"><select class="form__select" id="newStatus">${statusOptions(kind, a.status)}</select></div>
      <div class="form__row"><label class="form__label" for="adminNotes">Admin notes (internal)</label>
        <textarea class="form__textarea" id="adminNotes">${esc(a.admin_notes || '')}</textarea></div>
      <div id="statusMsg" class="mt-4"></div>`;

    modalFoot.innerHTML = `<button class="btn btn--outline" id="cancelStatusBtn">Close</button>
      <button class="btn btn--primary" id="saveStatusBtn" style="background:#0E7C5A;color:#fff;">Save changes</button>`;

    document.getElementById('cancelStatusBtn').addEventListener('click', closeModal);

    async function saveStatus(statusVal) {
      const msg = document.getElementById('statusMsg');
      const saveBtn = document.getElementById('saveStatusBtn');
      if (statusVal) document.getElementById('newStatus').value = statusVal;
      const picked = document.getElementById('newStatus').value;
      saveBtn.disabled = true; saveBtn.textContent = 'Saving…';
      setMessage(msg, '', 'info');
      try {
        await API.put(`/api/admin/${kind}-applications/${id}`, {
          status: picked,
          admin_notes: document.getElementById('adminNotes').value
        });
        const bigBtn = document.getElementById('bigStatusBtn');
        if (bigBtn) { bigBtn.style.cssText = statusButtonStyle(picked) + 'font-size:0.9rem;padding:10px 18px;cursor:default;'; bigBtn.textContent = statusButtonLabel(picked); }
        saveBtn.textContent = '✓ ' + statusButtonLabel(picked);
        saveBtn.style.background = (picked === 'declined') ? '#A4262C' : '#0E7C5A';
        setMessage(msg, `Status updated to: ${statusButtonLabel(picked)}`, 'success');
        showToast(`Status: ${statusButtonLabel(picked)}`, 'success');
        const badgeCell = document.querySelector(`button.status-action-btn[data-id="${id}"]`);
        if (badgeCell) { badgeCell.textContent = statusButtonLabel(picked); badgeCell.style.cssText = statusButtonStyle(picked); }
        setTimeout(() => { loadAdminTab(kind === 'charity' ? 'charity' : 'loans', true); }, 800);
      } catch (err) {
        setMessage(msg, err.message || 'Could not save.', 'error');
      } finally {
        saveBtn.disabled = false;
      }
    }

    document.getElementById('quickApproveBtn').addEventListener('click', () => saveStatus('approved'));
    document.getElementById('quickDeclineBtn').addEventListener('click', () => saveStatus('declined'));
    document.getElementById('quickReviewBtn').addEventListener('click', () => saveStatus('under_review'));
    document.getElementById('saveStatusBtn').addEventListener('click', () => saveStatus());

    document.getElementById('newStatus').addEventListener('change', function () {
      const picked = this.value;
      const bigBtn = document.getElementById('bigStatusBtn');
      if (bigBtn && picked) { bigBtn.style.cssText = statusButtonStyle(picked) + 'font-size:0.9rem;padding:10px 18px;cursor:default;'; bigBtn.textContent = 'Pick: ' + statusButtonLabel(picked); }
    });
  } catch (err) {
    modalBody.innerHTML = `<div style="color:var(--crimson);">${esc(err.message)}</div>`;
    modalFoot.innerHTML = `<button class="btn btn--outline" id="cancelStatusBtn">Close</button>`;
    document.getElementById('cancelStatusBtn').addEventListener('click', closeModal);
  }
}

function statusOptions(kind, current) {
  const charity = [['submitted','Submitted'],['under_review','Under Review'],['additional_info','Additional Information Required'],['approved','✓ Approved'],['declined','Declined']];
  const loan = [['received','Application Received'],['under_review','Under Review'],['additional_info','Additional Information Required'],['approved','✓ Approved'],['declined','Declined'],['disbursement_pending','Disbursement Pending'],['disbursed','✓ Disbursed']];
  const list = kind === 'charity' ? charity : loan;
  return list.map(([v, l]) => `<option value="${v}" ${v === current ? 'selected' : ''}>${esc(l)}</option>`).join('');
}
function closeModal() { document.getElementById('modalBackdrop').classList.remove('is-open'); }

/* ---------- Live Chat Inbox ---------- */
async function adminChat(box) {
  const data = await API.get('/api/admin/chat/threads');
  const threads = data.threads || [];
  if (selectedThreadId && !threads.find(t => String(t.id) === String(selectedThreadId))) selectedThreadId = null;
  box.innerHTML = `
    <div class="chat-admin">
      <div class="chat-threads" id="chatThreads">
        ${threads.length ? threads.map(t => `
          <div class="chat-thread ${String(t.id) === String(selectedThreadId) ? 'is-active' : ''}" data-id="${t.id}">
            <div class="chat-thread__name"><span>${esc(t.visitor_name || 'Guest')}</span>
            ${t.unread > 0 ? `<span class="chat-thread__unread">${t.unread}</span>` : ''}</div>
            <div class="chat-thread__last">${esc(t.last_message || '—')}</div>
          </div>`).join('') : '<div class="table__empty">No conversations yet.</div>'}
      </div>
      <div class="chat-panel">
        <div class="chat-panel__head">
          <div><div class="chat-panel__title" id="chatPanelTitle">Select a conversation</div>
            <div class="chat-panel__status" id="chatPanelStatus">—</div></div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn--primary btn--sm" id="joinThreadBtn" disabled>Join as live agent</button>
            <button class="btn btn--outline btn--sm" id="closeThreadBtn" disabled>Close</button>
          </div>
        </div>
        <div class="chat-panel__body" id="chatPanelBody"><div class="text-muted text-center" style="padding:40px 0;">Choose a thread on the left.</div></div>
        <div class="chat-panel__typing" id="chatPanelTyping">Adam is typing…</div>
        <div class="chat-panel__input">
          <input type="text" id="chatPanelInput" placeholder="Type reply…" disabled>
          <button class="btn btn--primary btn--sm" id="chatPanelSend" disabled>Send</button>
        </div>
      </div>
    </div>`;
  document.querySelectorAll('#chatThreads .chat-thread').forEach(el => {
    el.addEventListener('click', () => {
      document.querySelectorAll('#chatThreads .chat-thread').forEach(x => x.classList.remove('is-active'));
      el.classList.add('is-active');
      selectedThreadId = el.dataset.id;
      openAdminThread(selectedThreadId);
    });
  });
  document.getElementById('joinThreadBtn').addEventListener('click', async () => {
    if (!selectedThreadId) return;
    try { await API.post(`/api/admin/chat/threads/${selectedThreadId}/join`, {}); showToast('Joined as live agent — Adam', 'success'); openAdminThread(selectedThreadId); }
    catch (err) { showToast(err.message || 'Could not join.', 'error'); }
  });
  document.getElementById('closeThreadBtn').addEventListener('click', async () => {
    if (!selectedThreadId) return;
    try { await API.post(`/api/admin/chat/threads/${selectedThreadId}/close`, {}); showToast('Thread closed.', 'success'); loadAdminTab('chat'); }
    catch (err) { showToast(err.message || 'Could not close.', 'error'); }
  });
  document.getElementById('chatPanelSend').addEventListener('click', sendAdminReply);
  document.getElementById('chatPanelInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendAdminReply(); });
  if (selectedThreadId) openAdminThread(selectedThreadId);
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(() => { if (selectedThreadId && currentTab === 'chat') openAdminThread(selectedThreadId, true); }, 3000);
}

async function openAdminThread(threadId, silent = false) {
  try {
    const data = await API.get(`/api/admin/chat/threads/${threadId}`);
    const thread = data.thread;
    const messages = data.messages || [];
    const body = document.getElementById('chatPanelBody');
    const title = document.getElementById('chatPanelTitle');
    const status = document.getElementById('chatPanelStatus');
    const input = document.getElementById('chatPanelInput');
    const send = document.getElementById('chatPanelSend');
    const joinBtn = document.getElementById('joinThreadBtn');
    const closeBtn = document.getElementById('closeThreadBtn');
    if (!body) return;
    title.textContent = (thread.visitor_name || 'Guest') + (thread.visitor_email ? ' · ' + thread.visitor_email : '');
    status.textContent = thread.status === 'with_agent' ? 'Live agent Adam is in this chat — 24h validity resets on every message' : thread.status === 'closed' ? 'Closed' : 'Waiting — bot replying';
    const savedFocus = document.activeElement === input;
    body.innerHTML = messages.map(m => {
      if (m.sender === 'agent' && m.body === 'Live agent added') return `<div class="hof-msg__system">Live agent joined — Adam</div>`;
      const cls = m.sender === 'user' ? 'hof-msg--user' : m.sender === 'agent' ? 'hof-msg--agent' : 'hof-msg--bot';
      const name = m.sender === 'user' ? (thread.visitor_name || 'Guest') : m.sender === 'agent' ? 'Adam' : (m.sender_name || 'Tom');
      return `<div class="hof-msg ${cls}"><span class="hof-msg__name">${esc(name)}</span>${esc(m.body)}</div>`;
    }).join('') || '<div class="text-muted text-center" style="padding:40px 0;">No messages yet.</div>';
    body.scrollTop = body.scrollHeight;
    const canReply = thread.status === 'with_agent';
    input.disabled = !canReply; send.disabled = !canReply;
    joinBtn.disabled = thread.status !== 'open'; closeBtn.disabled = thread.status === 'closed';
    if (savedFocus) input.focus();
  } catch (err) { if (!silent) showToast(err.message || 'Could not load thread.', 'error'); }
}

async function sendAdminReply() {
  const input = document.getElementById('chatPanelInput');
  const text = input.value.trim();
  if (!text || !selectedThreadId) return;
  input.value = '';
  const typing = document.getElementById('chatPanelTyping');
  typing.classList.add('is-on');
  try { await API.post(`/api/admin/chat/threads/${selectedThreadId}/message`, { body: text }); await openAdminThread(selectedThreadId); }
  catch (err) { showToast(err.message || 'Could not send.', 'error'); }
  finally { setTimeout(() => typing.classList.remove('is-on'), 600); }
}

/* ---------- Programs / Products / Announcements / Contact / Audit ---------- */
async function adminPrograms(box) {
  const data = await API.get('/api/admin/charity-programs');
  const list = data.programs || [];
  box.innerHTML = `<div class="toolbar"><button class="btn btn--primary btn--sm" id="newProgramBtn">+ New Program</button></div>
    <div class="panel"><div class="panel__body panel__body--flush">
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Description</th><th>Active</th><th></th></tr></thead>
      <tbody>${list.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.description || '')}</td><td>${p.is_active ? 'Yes' : 'No'}</td>
      <td><button class="btn btn--sm btn--outline" data-edit="${p.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="table__empty">No charity programs yet.</div>`}
    </div></div>`;
  document.getElementById('newProgramBtn').addEventListener('click', () => programModal(null));
  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => programModal(list.find(x => String(x.id) === b.dataset.edit))));
}
function programModal(p) {
  const editing = !!p;
  const mTitle = document.getElementById('modalTitle'), mBody = document.getElementById('modalBody'), mFoot = document.getElementById('modalFooter');
  mTitle.textContent = editing ? 'Edit Program' : 'New Program';
  mBody.innerHTML = `<div class="form__row"><label class="form__label">Name</label><input class="form__input" id="pmName" value="${esc(p?.name || '')}"></div>
    <div class="form__row"><label class="form__label">Description</label><textarea class="form__textarea" id="pmDesc">${esc(p?.description || '')}</textarea></div>
    <div class="form__row"><label class="form__check"><input type="checkbox" id="pmActive" ${(!p || p.is_active) ? 'checked' : ''}><span>Active</span></label></div>
    <div id="pmMsg" class="mt-4"></div>`;
  mFoot.innerHTML = `<button class="btn btn--outline" id="pmCancel">Cancel</button><button class="btn btn--primary" id="pmSave">Save</button>`;
  document.getElementById('modalBackdrop').classList.add('is-open');
  document.getElementById('pmCancel').addEventListener('click', closeModal);
  document.getElementById('pmSave').addEventListener('click', async () => {
    const msg = document.getElementById('pmMsg');
    const payload = { name: document.getElementById('pmName').value.trim(), description: document.getElementById('pmDesc').value.trim(), is_active: document.getElementById('pmActive').checked };
    if (!payload.name) { setMessage(msg, 'Name is required.', 'error'); return; }
    try { if (editing) await API.put('/api/admin/charity-programs/' + p.id, payload); else await API.post('/api/admin/charity-programs', payload); closeModal(); loadAdminTab('programs'); showToast('Program saved.', 'success'); }
    catch (err) { setMessage(msg, err.message, 'error'); }
  });
}
async function adminProducts(box) {
  const data = await API.get('/api/admin/loan-products');
  const list = data.products || [];
  box.innerHTML = `<div class="toolbar"><button class="btn btn--primary btn--sm" id="newProductBtn">+ New Loan Product</button></div>
    <div class="panel"><div class="panel__body panel__body--flush">
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Amount range</th><th>Terms</th><th>Active</th><th></th></tr></thead>
      <tbody>${list.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.min_amount || '—')} – ${esc(p.max_amount || '—')}</td>
      <td>${esc(p.repayment_terms || '—')}</td><td>${p.is_active ? 'Yes' : 'No'}</td>
      <td><button class="btn btn--sm btn--outline" data-edit="${p.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="table__empty">No loan products yet.</div>`}
    </div></div>`;
  document.getElementById('newProductBtn').addEventListener('click', () => productModal(null));
  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => productModal(list.find(x => String(x.id) === b.dataset.edit))));
}
function productModal(p) {
  const editing = !!p;
  const mTitle = document.getElementById('modalTitle'), mBody = document.getElementById('modalBody'), mFoot = document.getElementById('modalFooter');
  mTitle.textContent = editing ? 'Edit Loan Product' : 'New Loan Product';
  mBody.innerHTML = `<div class="form__row"><label class="form__label">Name</label><input class="form__input" id="pmName" value="${esc(p?.name || '')}"></div>
    <div class="form__row"><label class="form__label">Description</label><textarea class="form__textarea" id="pmDesc">${esc(p?.description || '')}</textarea></div>
    <div class="form__grid"><div class="form__row"><label class="form__label">Min amount</label><input class="form__input" id="pmMin" type="number" value="${esc(p?.min_amount || '')}"></div>
    <div class="form__row"><label class="form__label">Max amount</label><input class="form__input" id="pmMax" type="number" value="${esc(p?.max_amount || '')}"></div></div>
    <div class="form__row"><label class="form__label">Interest rate note</label><input class="form__input" id="pmInterest" value="${esc(p?.interest_rate_note || '')}"></div>
    <div class="form__row"><label class="form__label">Repayment terms</label><input class="form__input" id="pmTerms" value="${esc(p?.repayment_terms || '')}"></div>
    <div class="form__row"><label class="form__label">Fees note</label><input class="form__input" id="pmFees" value="${esc(p?.fees_note || '')}"></div>
    <div class="form__row"><label class="form__label">Eligibility note</label><textarea class="form__textarea" id="pmElig">${esc(p?.eligibility_note || '')}</textarea></div>
    <div class="form__row"><label class="form__check"><input type="checkbox" id="pmActive" ${(!p || p.is_active) ? 'checked' : ''}><span>Active</span></label></div>
    <div id="pmMsg" class="mt-4"></div>`;
  mFoot.innerHTML = `<button class="btn btn--outline" id="pmCancel">Cancel</button><button class="btn btn--primary" id="pmSave">Save</button>`;
  document.getElementById('modalBackdrop').classList.add('is-open');
  document.getElementById('pmCancel').addEventListener('click', closeModal);
  document.getElementById('pmSave').addEventListener('click', async () => {
    const msg = document.getElementById('pmMsg');
    const payload = { name: document.getElementById('pmName').value.trim(), description: document.getElementById('pmDesc').value.trim(), min_amount: document.getElementById('pmMin').value || null, max_amount: document.getElementById('pmMax').value || null, interest_rate_note: document.getElementById('pmInterest').value.trim(), repayment_terms: document.getElementById('pmTerms').value.trim(), fees_note: document.getElementById('pmFees').value.trim(), eligibility_note: document.getElementById('pmElig').value.trim(), is_active: document.getElementById('pmActive').checked };
    if (!payload.name) { setMessage(msg, 'Name is required.', 'error'); return; }
    try { if (editing) await API.put('/api/admin/loan-products/' + p.id, payload); else await API.post('/api/admin/loan-products', payload); closeModal(); loadAdminTab('products'); showToast('Loan product saved.', 'success'); }
    catch (err) { setMessage(msg, err.message, 'error'); }
  });
}
async function adminAnnouncements(box) {
  const data = await API.get('/api/admin/announcements');
  const list = data.announcements || [];
  box.innerHTML = `<div class="toolbar"><button class="btn btn--primary btn--sm" id="newAnnBtn">+ New Announcement</button></div>
    <div class="panel"><div class="panel__body panel__body--flush">
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Title</th><th>Body</th><th>Active</th><th>Created</th><th></th></tr></thead>
      <tbody>${list.map(a => `<tr><td>${esc(a.title)}</td><td>${esc((a.body || '').slice(0, 60))}${(a.body || '').length > 60 ? '…' : ''}</td>
      <td>${a.is_active ? 'Yes' : 'No'}</td><td>${fmtDate(a.created_at)}</td><td><button class="btn btn--sm btn--outline" data-edit="${a.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="table__empty">No announcements yet.</div>`}
    </div></div>`;
  document.getElementById('newAnnBtn').addEventListener('click', () => annModal(null));
  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => annModal(list.find(x => String(x.id) === b.dataset.edit))));
}
function annModal(a) {
  const editing = !!a;
  const mTitle = document.getElementById('modalTitle'), mBody = document.getElementById('modalBody'), mFoot = document.getElementById('modalFooter');
  mTitle.textContent = editing ? 'Edit Announcement' : 'New Announcement';
  mBody.innerHTML = `<div class="form__row"><label class="form__label">Title</label><input class="form__input" id="amTitle" value="${esc(a?.title || '')}"></div>
    <div class="form__row"><label class="form__label">Body</label><textarea class="form__textarea" id="amBody">${esc(a?.body || '')}</textarea></div>
    <div class="form__row"><label class="form__check"><input type="checkbox" id="amActive" ${(!a || a.is_active) ? 'checked' : ''}><span>Show on homepage</span></label></div>
    <div id="amMsg" class="mt-4"></div>`;
  mFoot.innerHTML = `<button class="btn btn--outline" id="amCancel">Cancel</button><button class="btn btn--primary" id="amSave">Save</button>`;
  document.getElementById('modalBackdrop').classList.add('is-open');
  document.getElementById('amCancel').addEventListener('click', closeModal);
  document.getElementById('amSave').addEventListener('click', async () => {
    const msg = document.getElementById('amMsg');
    const payload = { title: document.getElementById('amTitle').value.trim(), body: document.getElementById('amBody').value.trim(), is_active: document.getElementById('amActive').checked };
    if (!payload.title) { setMessage(msg, 'Title is required.', 'error'); return; }
    try { if (editing) await API.put('/api/admin/announcements/' + a.id, payload); else await API.post('/api/admin/announcements', payload); closeModal(); loadAdminTab('announcements'); showToast('Announcement saved.', 'success'); }
    catch (err) { setMessage(msg, err.message, 'error'); }
  });
}
async function adminContactInfo(box) {
  const data = await API.get('/api/admin/contact-info');
  const c = data.contact || {};
  box.innerHTML = `<div class="panel"><div class="panel__header"><div class="panel__title">Contact &amp; Alert Email</div></div>
    <div class="panel__body">
      <form id="ciForm" class="form" novalidate>
        <div class="form__row"><label class="form__label">Public contact email</label><input class="form__input" id="ciEmail" value="${esc(c.email || '')}"></div>
        <div class="form__row"><label class="form__label">Public contact phone</label><input class="form__input" id="ciPhone" value="${esc(c.phone || '')}"></div>
        <div class="form__row"><label class="form__label">Public contact address</label><textarea class="form__textarea" id="ciAddress">${esc(c.address || '')}</textarea></div>
        <div class="form__footer"><button class="btn btn--primary" type="submit">Save public contact</button></div>
        <div id="ciMsg" class="mt-4"></div>
      </form>
      <hr style="margin:28px 0;border:none;border-top:1px solid var(--grey-border);">
      <form id="alertEmailForm" class="form" novalidate>
        <h3 style="font-family:var(--font-heading);font-size:1.05rem;color:var(--navy);margin-bottom:10px;">Admin alert email</h3>
        <p style="font-size:0.85rem;color:var(--text-muted);margin-bottom:14px;">Notifications for new signups, loan/charity applications, contact messages and chat activity are sent here.</p>
        <div class="form__row"><label class="form__label">Alert email address</label><input class="form__input" id="alertEmail" value="${esc(c.email || '')}" placeholder="tylerperrystudioff@gmail.com"></div>
        <div class="form__footer"><button class="btn btn--primary" type="submit">Save alert email</button></div>
        <div id="alertMsg" class="mt-4"></div>
      </form>
    </div></div>`;
  document.getElementById('ciForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('ciMsg');
    try { await API.put('/api/admin/contact-info', { email: document.getElementById('ciEmail').value.trim(), phone: document.getElementById('ciPhone').value.trim(), address: document.getElementById('ciAddress').value.trim() }); setMessage(msg, 'Saved.', 'success'); showToast('Contact info saved.', 'success'); }
    catch (err) { setMessage(msg, err.message, 'error'); }
  });
  document.getElementById('alertEmailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('alertMsg');
    const email = document.getElementById('alertEmail').value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setMessage(msg, 'Please enter a valid email.', 'error'); return; }
    try { await API.put('/api/admin/contact-info', { email: email, phone: document.getElementById('ciPhone').value.trim(), address: document.getElementById('ciAddress').value.trim() }); setMessage(msg, 'Alert email saved. Notifications will be sent here.', 'success'); showToast('Alert email saved.', 'success'); }
    catch (err) { setMessage(msg, err.message, 'error'); }
  });
}
async function adminAudit(box) {
  const data = await API.get('/api/admin/audit-log?limit=200');
  const rows = data.logs || [];
  box.innerHTML = `<div class="panel"><div class="panel__header"><div class="panel__title">Audit Log (last 200 events)</div></div>
    <div class="panel__body panel__body--flush">
      ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th></tr></thead>
      <tbody>${rows.map(r => `<tr class="admin-activity-row" style="cursor:pointer;" data-target="${esc(r.target_type || '')}" data-target-id="${esc(r.target_id || '')}">
        <td>${fmtDateTime(r.created_at)}</td><td>${esc(r.actor_email || '—')}</td><td>${esc(r.action)}</td><td>${esc(r.target_type || '')}${r.target_id ? ' #' + r.target_id : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="table__empty">No audit events yet.</div>`}
    </div></div>`;
  box.querySelectorAll('.admin-activity-row').forEach(row => {
    row.addEventListener('click', () => {
      const t = row.dataset.target, id = row.dataset.targetId;
      if (t === 'charity_application' && id) openApplication('charity', id);
      else if (t === 'loan_application' && id) openApplication('loan', id);
      else if (t === 'user' && id) openUserProfile(id);
    });
  });
}
async function exportCSV(kind) {
  try {
    const url = `/api/admin/${kind}-applications/export`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error('Export failed');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${kind}-applications-${Date.now()}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(a.href);
    showToast('CSV downloaded.', 'success');
  } catch (err) { showToast(err.message || 'Export failed.', 'error'); }
}