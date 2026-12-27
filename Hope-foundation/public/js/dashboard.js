/* ============================================================
   dashboard.js — User dashboard
   - Auto-restore last tab
   - Clean 401 handling (redirect to login with message)
   - Live pop-ups for new notifications
   ============================================================ */

let currentUser = null;
let notifPollTimer = null;
let lastSeenNotifId = 0;
let lastNotifCount = -1;

document.addEventListener('DOMContentLoaded', async () => {
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', logoutAndRedirect);

  document.querySelectorAll('.dash__nav a[data-tab]').forEach(a => {
    a.addEventListener('click', (e) => { e.preventDefault(); switchTab(a.dataset.tab); });
  });

  try {
    const me = await API.get('/api/auth/me');
    if (!me || !me.user) {
      showLoginNeeded();
      return;
    }
    currentUser = me.user;

    if (typeof HOF !== 'undefined') {
      HOF.remember({ email: currentUser.email, name: currentUser.full_name || '', phone: currentUser.phone || '' });
    }

    const title = document.getElementById('welcomeTitle');
    const sub   = document.getElementById('welcomeSubtitle');
    if (title) title.textContent = `Welcome, ${currentUser.full_name || currentUser.email}`;
    if (sub)   sub.textContent   = 'Manage your applications below.';

    /* Restore last tab */
    let initialTab = 'overview';
    try {
      const fromBell = sessionStorage.getItem('hof_open_tab');
      if (fromBell) { initialTab = fromBell; sessionStorage.removeItem('hof_open_tab'); }
      else if (window.location.hash && window.location.hash.includes('notifications')) initialTab = 'notifications';
      else {
        const last = HOF.lastTab();
        if (last) initialTab = last;
      }
    } catch (_) {}

    await switchTab(initialTab);
    startNotificationPoll();
  } catch (err) {
    if (err && err.status === 401) showLoginNeeded();
  }
});

function showLoginNeeded() {
  const box = document.getElementById('dashboardContent');
  if (box) {
    box.innerHTML = `
      <div class="panel">
        <div class="panel__body text-center" style="padding:32px 16px;">
          <h3 style="font-family:var(--font-heading);color:var(--navy);margin-bottom:8px;">Please log in again</h3>
          <p class="text-muted" style="margin-bottom:16px;">Your session is no longer valid. Your data is safe — just log in with your correct email and password.</p>
          <a href="./login.html" class="btn btn--primary">Go to Log In</a>
        </div>
      </div>`;
  }
}

function startNotificationPoll() {
  if (notifPollTimer) return;
  pollNotifications();
  notifPollTimer = setInterval(pollNotifications, 15000);
}

async function pollNotifications() {
  if (typeof API === 'undefined') return;
  try {
    const data = await API.get('/api/user/notifications');
    const ns = data.notifications || [];
    const newest = ns.reduce((m, n) => Math.max(m, n.id), 0);

    if (lastSeenNotifId === 0) {
      lastSeenNotifId = newest;
      lastNotifCount = ns.filter(n => !n.is_read).length;
      paintBellBadge(lastNotifCount);
      return;
    }

    const newOnes = ns.filter(n => n.id > lastSeenNotifId);
    if (newOnes.length) {
      newOnes.forEach(n => {
        if (typeof window.hofLiveToast === 'function') {
          window.hofLiveToast(n.title || 'Notification', n.body || '', 'notif');
        }
      });
      lastSeenNotifId = newest;
    }

    const unread = ns.filter(n => !n.is_read).length;
    if (unread !== lastNotifCount) {
      lastNotifCount = unread;
      paintBellBadge(unread);
    }
  } catch (_) {}
}

async function switchTab(tab) {
  if (typeof HOF !== 'undefined') HOF.saveLastTab(tab);
  document.querySelectorAll('.dash__nav a[data-tab]').forEach(x => {
    x.classList.toggle('is-active', x.dataset.tab === tab);
  });
  await loadTab(tab);
}

async function loadTab(tab) {
  const box = document.getElementById('dashboardContent');
  if (!box) return;
  box.innerHTML = '<div class="panel"><div class="panel__body text-center text-muted">Loading…</div></div>';

  try {
    if (tab === 'overview')       return await renderOverview(box);
    if (tab === 'applications')   return await renderApplications(box);
    if (tab === 'notifications')  return await renderNotifications(box);
    if (tab === 'profile')        return await renderProfile(box);
  } catch (err) {
    if (err && err.status === 401) return showLoginNeeded();
    box.innerHTML = `<div class="panel"><div class="panel__body text-center" style="color:var(--crimson);">${esc(err.message)}</div></div>`;
  }
}

async function renderOverview(box) {
  const [charity, loans, notifs] = await Promise.all([
    API.get('/api/user/charity-applications'),
    API.get('/api/user/loan-applications'),
    API.get('/api/user/notifications')
  ]);

  const cApps = charity.applications || [];
  const lApps = loans.applications   || [];
  const ns    = notifs.notifications || [];
  const unread = ns.filter(n => !n.is_read).length;
  const approved = [...cApps, ...lApps].filter(a => a.status === 'approved' || a.status === 'disbursed').length;

  box.innerHTML = `
    <div class="stats">
      <div class="stat" role="button" tabindex="0" data-goto="applications" style="cursor:pointer;">
        <div class="stat__label">Charity Applications</div>
        <div class="stat__value">${cApps.length}</div>
        <div class="stat__note">Total submitted</div>
      </div>
      <div class="stat" role="button" tabindex="0" data-goto="applications" style="cursor:pointer;">
        <div class="stat__label">Loan Applications</div>
        <div class="stat__value">${lApps.length}</div>
        <div class="stat__note">Total submitted</div>
      </div>
      <div class="stat" role="button" tabindex="0" data-goto="notifications" style="cursor:pointer;">
        <div class="stat__label">Unread Notifications</div>
        <div class="stat__value">${unread}</div>
        <div class="stat__note">Awaiting your attention</div>
      </div>
      <div class="stat" role="button" tabindex="0" data-goto="applications" style="cursor:pointer;">
        <div class="stat__label">Approved</div>
        <div class="stat__value">${approved}</div>
        <div class="stat__note">Across both programs</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel__header"><div class="panel__title">Quick actions</div></div>
      <div class="panel__body" style="display:flex;gap:12px;flex-wrap:wrap;">
        <a class="btn btn--primary" href="./charity.html">New Charity Application</a>
        <a class="btn btn--primary" href="./loans.html">New Loan Application</a>
        <a class="btn btn--outline" href="./tracking.html">Track by Reference</a>
        <a class="btn btn--outline" href="./contact.html">Contact Support</a>
      </div>
    </div>`;

  box.querySelectorAll('.stat[data-goto]').forEach(card => {
    card.addEventListener('click', () => switchTab(card.dataset.goto));
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') switchTab(card.dataset.goto); });
  });
}

async function renderApplications(box) {
  const [charity, loans] = await Promise.all([
    API.get('/api/user/charity-applications'),
    API.get('/api/user/loan-applications')
  ]);

  const cApps = charity.applications || [];
  const lApps = loans.applications   || [];

  box.innerHTML = `
    <div class="panel">
      <div class="panel__header"><div class="panel__title">Charity Applications</div></div>
      <div class="panel__body panel__body--flush">
        ${cApps.length ? `
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Reference</th><th>Type</th><th>Amount</th><th>Status</th><th>Submitted</th></tr></thead>
            <tbody>${cApps.map(a => `
              <tr><td class="table__ref">${esc(a.reference)}</td><td>${esc(a.assistance_type || '—')}</td>
              <td>${a.amount_requested ? esc(a.amount_requested) : '—'}</td><td>${statusBadge(a.status)}</td>
              <td>${fmtDate(a.created_at)}</td></tr>`).join('')}</tbody>
          </table></div>` : `<div class="table__empty">No charity applications yet.</div>`}
      </div>
    </div>

    <div class="panel">
      <div class="panel__header"><div class="panel__title">Loan Applications</div></div>
      <div class="panel__body panel__body--flush">
        ${lApps.length ? `
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Reference</th><th>Amount</th><th>Period</th><th>Status</th><th>Submitted</th></tr></thead>
            <tbody>${lApps.map(a => `
              <tr><td class="table__ref">${esc(a.reference)}</td><td>${esc(a.amount_requested || '—')}</td>
              <td>${esc(a.repayment_period || '—')}</td><td>${statusBadge(a.status)}</td>
              <td>${fmtDate(a.created_at)}</td></tr>`).join('')}</tbody>
          </table></div>` : `<div class="table__empty">No loan applications yet.</div>`}
      </div>
    </div>`;
}

async function renderNotifications(box) {
  const data = await API.get('/api/user/notifications');
  const ns = data.notifications || [];

  box.innerHTML = `
    <div class="panel">
      <div class="panel__header"><div class="panel__title">Notifications</div></div>
      <div class="panel__body panel__body--flush">
        ${ns.length ? `<div class="notif-list">
          ${ns.map(n => `
            <div class="notif">
              <div class="notif__dot" style="${n.is_read ? 'background:transparent;border:1px solid var(--grey-border);' : ''}"></div>
              <div class="notif__body"><div class="notif__title">${esc(n.title)}</div><div class="notif__text">${esc(n.body || '')}</div></div>
              <div class="notif__time">${fmtDate(n.created_at)}</div>
            </div>`).join('')}
        </div>` : `<div class="table__empty">No notifications yet.</div>`}
      </div>
    </div>`;

  try { await API.post('/api/user/notifications/read-all', {}); } catch (_) {}
  if (typeof paintBellBadge === 'function') paintBellBadge(0);
}

async function renderProfile(box) {
  const me = await API.get('/api/auth/me');
  const u = me.user || {};

  box.innerHTML = `
    <div class="panel">
      <div class="panel__header"><div class="panel__title">Profile information</div></div>
      <div class="panel__body">
        <form id="profileForm" class="form" novalidate>
          <div class="form__grid">
            <div class="form__row"><label class="form__label" for="pfFullName">Full name</label>
              <input class="form__input" type="text" id="pfFullName" value="${esc(u.full_name || '')}"></div>
            <div class="form__row"><label class="form__label" for="pfPhone">Phone number</label>
              <input class="form__input" type="tel" id="pfPhone" value="${esc(u.phone || '')}"></div>
            <div class="form__row"><label class="form__label" for="pfCountry">Country</label>
              <input class="form__input" type="text" id="pfCountry" value="${esc(u.country || '')}"></div>
            <div class="form__row"><label class="form__label" for="pfState">State or region</label>
              <input class="form__input" type="text" id="pfState" value="${esc(u.state_region || '')}"></div>
          </div>
          <div class="form__row"><label class="form__label" for="pfAddress">Address</label>
            <input class="form__input" type="text" id="pfAddress" value="${esc(u.address || '')}"></div>
          <div class="form__row"><label class="form__label">Email</label>
            <input class="form__input" type="email" value="${esc(u.email || '')}" disabled>
            <span class="form__hint">Email cannot be changed here. Contact support if needed.</span></div>
          <div class="form__footer"><button type="submit" class="btn btn--primary" id="profileSaveBtn">Save Changes</button></div>
          <div id="profileMsg" class="mt-4"></div>
        </form>
      </div>
    </div>`;

  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('profileSaveBtn');
    const msg = document.getElementById('profileMsg');
    btn.disabled = true; btn.textContent = 'Saving…'; setMessage(msg, '', 'info');
    try {
      await API.put('/api/user/profile', {
        full_name:    document.getElementById('pfFullName').value.trim(),
        phone:        document.getElementById('pfPhone').value.trim(),
        country:      document.getElementById('pfCountry').value.trim(),
        state_region: document.getElementById('pfState').value.trim(),
        address:      document.getElementById('pfAddress').value.trim()
      });
      setMessage(msg, 'Profile updated.', 'success');
      showToast('Profile updated.', 'success');
      if (typeof HOF !== 'undefined') {
        HOF.remember({
          email: u.email,
          name:  document.getElementById('pfFullName').value.trim(),
          phone: document.getElementById('pfPhone').value.trim()
        });
      }
    } catch (err) {
      setMessage(msg, err.message || 'Could not save.', 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Save Changes';
    }
  });
}