/* ============================================================
   main.js — 1s loader + black live chat (arrow send, 24h)
             + notification bell + live pop-ups
             + 3-line (☰) accessible menu with Logout → Login
             + 3-tap Live Chat → admin
   ============================================================ */

(function rememberPage() {
  try {
    const page = window.location.pathname.split('/').pop() || 'index.html';
    if (typeof HOF !== 'undefined') HOF.saveLastPage(page);
  } catch (_) {}
})();

(function loadingScreen() {
  if (window.__hofLoadingStarted) return;
  window.__hofLoadingStarted = true;
  const css = document.createElement('style');
  css.textContent = `
    #hof-loader { position: fixed; inset: 0; z-index: 99998; background: linear-gradient(135deg, #071426 0%, #0B1F3A 55%, #16305A 100%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; transition: opacity 500ms ease, visibility 500ms ease; opacity: 1; visibility: visible; }
    #hof-loader.is-done { opacity: 0; visibility: hidden; pointer-events: none; }
    #hof-loader .hof-loader__mark { width: 76px; height: 76px; animation: hofLoaderPulse 1.2s ease-in-out infinite; }
    #hof-loader .hof-loader__name { font-family: 'Playfair Display', Georgia, serif; color: #FDFBF7; font-size: 1.1rem; font-weight: 700; letter-spacing: 0.04em; text-align: center; }
    #hof-loader .hof-loader__sub { font-family: 'Inter', -apple-system, sans-serif; color: #C8A95E; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.22em; text-transform: uppercase; }
    #hof-loader .hof-loader__bar { width: 180px; height: 3px; border-radius: 999px; background: rgba(200,169,94,0.20); overflow: hidden; margin-top: 8px; }
    #hof-loader .hof-loader__bar span { display: block; height: 100%; width: 40%; background: linear-gradient(90deg, #C8A95E, #E3CB8A); border-radius: 999px; animation: hofLoaderSlide 1.0s ease-in-out infinite; }
    @keyframes hofLoaderPulse { 0%,100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.06); opacity: 0.85; } }
    @keyframes hofLoaderSlide { 0% { transform: translateX(-100%); } 100% { transform: translateX(280%); } }
  `;
  document.head.appendChild(css);
  const wrap = document.createElement('div');
  wrap.id = 'hof-loader';
  wrap.innerHTML = `
    <svg class="hof-loader__mark" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="48" height="48" rx="10" fill="#0B1F3A" stroke="#C8A95E" stroke-width="1.5"/>
      <path d="M14 12v24M34 12v24M14 24h20" stroke="#C8A95E" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="24" cy="24" r="4" fill="#C8A95E"/>
    </svg>
    <div class="hof-loader__name">Tyler Perry Hope &amp; Foundation</div>
    <div class="hof-loader__sub">Loading</div>
    <div class="hof-loader__bar"><span></span></div>
  `;
  const attach = () => { document.body.appendChild(wrap); setTimeout(() => { wrap.classList.add('is-done'); setTimeout(() => wrap.remove(), 600); }, 1000); };
  if (document.body) attach();
  else document.addEventListener('DOMContentLoaded', attach);
})();

/* ---- LIVE POP-UP TOAST ---- */
window.hofLiveToast = function (title, body) {
  if (document.getElementById('hof-live-toast')) return;
  const css = document.createElement('style');
  css.textContent = `
    #hof-live-toast { position: fixed; top: 24px; left: 50%; transform: translateX(-50%) translateY(-20px); background: #000; color: #FDFBF7; padding: 14px 20px; border-radius: 14px; border-left: 4px solid #C8A95E; box-shadow: 0 16px 40px rgba(0,0,0,0.55); max-width: 420px; width: calc(100vw - 32px); z-index: 2147483647; opacity: 0; transition: opacity 300ms ease, transform 300ms ease; font-family: 'Inter', -apple-system, sans-serif; font-size: 0.85rem; line-height: 1.5; }
    #hof-live-toast.is-on { opacity: 1; transform: translateX(-50%) translateY(0); }
    #hof-live-toast .hof-live-toast__title { font-family: 'Playfair Display', serif; font-weight: 700; font-size: 0.95rem; color: #C8A95E; margin-bottom: 2px; }
    #hof-live-toast .hof-live-toast__body { color: #E5E5E5; }
    @media (max-width: 480px) { #hof-live-toast { top: 80px; } }
  `;
  document.head.appendChild(css);
  const el = document.createElement('div');
  el.id = 'hof-live-toast';
  el.innerHTML = `<div class="hof-live-toast__title">${esc(title)}</div><div class="hof-live-toast__body">${esc(body)}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-on'));
  setTimeout(() => { el.classList.remove('is-on'); setTimeout(() => el.remove(), 300); }, 4500);
};

/* ---- 3-LINE (☰) MENU WITH LOGOUT → LOGIN OPTIONS ---- */
(function threeLineMenu() {
  if (window.__hofMenuBuilt) return;
  window.__hofMenuBuilt = true;

  const css = document.createElement('style');
  css.textContent = `
    #hof-menu-btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: 42px; height: 42px; border-radius: 10px;
      background: rgba(255,255,255,0.10);
      color: #FDFBF7; font-size: 1.4rem; font-weight: 700;
      border: 1.5px solid #C8A95E; cursor: pointer;
      transition: background 150ms ease, transform 150ms ease;
      font-family: 'Inter', -apple-system, sans-serif;
      line-height: 1; padding: 0;
    }
    #hof-menu-btn:hover { background: rgba(200,169,94,0.25); transform: scale(1.04); }
    #hof-menu-btn:focus-visible { outline: 3px solid #E3CB8A; outline-offset: 2px; }

    #hof-menu-dropdown {
      position: fixed; top: 76px; right: 12px; z-index: 2147483640;
      background: #0B1F3A; color: #FDFBF7;
      border: 2px solid #C8A95E; border-radius: 16px;
      padding: 12px; min-width: 240px; max-width: calc(100vw - 24px);
      box-shadow: 0 20px 50px rgba(0,0,0,0.55);
      display: none; flex-direction: column; gap: 8px;
      font-family: 'Inter', -apple-system, sans-serif;
    }
    #hof-menu-dropdown.is-open { display: flex; }
    #hof-menu-dropdown a,
    #hof-menu-dropdown button {
      display: block; width: 100%; text-align: left;
      padding: 12px 14px; border-radius: 10px;
      background: rgba(255,255,255,0.06); color: #FDFBF7;
      font-size: 0.9rem; font-weight: 600; text-decoration: none;
      border: 1px solid rgba(200,169,94,0.25); cursor: pointer;
    }
    #hof-menu-dropdown a:hover,
    #hof-menu-dropdown button:hover { background: rgba(200,169,94,0.20); }
    #hof-menu-logout {
      background: #0E7C5A !important; color: #fff !important;
      border: 2px solid #E3CB8A !important; font-weight: 700 !important;
      text-align: center !important; font-size: 0.95rem !important;
    }
    #hof-menu-logout:hover { background: #0A5E44 !important; }
    #hof-menu-login {
      background: #C8A95E !important; color: #071426 !important;
      border: 2px solid #C8A95E !important; font-weight: 700 !important;
      text-align: center !important; font-size: 0.95rem !important;
    }
  `;
  document.head.appendChild(css);

  function attach() {
    const actions = document.querySelector('.navbar__actions');
    const inner = document.querySelector('.navbar__inner');
    if (!actions && !inner) return;

    /* Remove old hamburger toggle if it exists to avoid duplicate */
    const oldToggle = document.getElementById('navToggle');
    if (oldToggle && oldToggle.parentNode) oldToggle.style.display = 'none';

    if (document.getElementById('hof-menu-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'hof-menu-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Open menu — Logout or go to login');
    btn.title = 'Menu';
    btn.innerHTML = '☰';

    if (actions) actions.appendChild(btn);
    else inner.appendChild(btn);

    const drop = document.createElement('div');
    drop.id = 'hof-menu-dropdown';
    drop.innerHTML = `
      <a href="./index.html">🏠 Home</a>
      <a href="./dashboard.html">📊 My Dashboard</a>
      <a href="./admin.html">🛡️ Admin Dashboard</a>
      <a href="./charity.html">🤝 Charity</a>
      <a href="./loans.html">📄 Loans</a>
      <a href="./tracking.html">🔎 Track Application</a>
      <a href="./contact.html">✉️ Contact Support</a>
      <button id="hof-menu-logout" type="button">🚪 Log Out → Login Options</button>
      <a id="hof-menu-login" href="./login.html">🔑 Go to Login</a>
    `;
    document.body.appendChild(drop);

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      drop.classList.toggle('is-open');
    });

    drop.addEventListener('click', (e) => { e.stopPropagation(); });
    document.addEventListener('click', () => drop.classList.remove('is-open'));

    document.getElementById('hof-menu-logout').addEventListener('click', async function () {
      this.disabled = true;
      this.textContent = 'Logging out…';
      try { await API.post('/api/auth/logout', {}); } catch (_) {}
      try { if (typeof HOF !== 'undefined') HOF.forgetRemembered(); } catch (_) {}
      try { sessionStorage.removeItem('hof_admin_passcode'); } catch (_) {}
      window.__hofAdminUnlocked = false;
      window.__hofAdminPasscode = null;
      window.location.href = './login.html';
    });
  }

  if (document.body) attach();
  else document.addEventListener('DOMContentLoaded', attach);
  setTimeout(attach, 400);
})();

/* ---- NOTIFICATION BELL ---- */
(function notificationBell() {
  if (window.__hofBellBuilt) return;
  window.__hofBellBuilt = true;
  const css = document.createElement('style');
  css.textContent = `
    #hof-bell-btn { position: relative; width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,0.08); color: #C8A95E; border: 1px solid rgba(200,169,94,0.35); display: inline-flex; align-items: center; justify-content: center; font-size: 1.1rem; cursor: pointer; transition: transform 150ms ease; font-family: 'Inter', -apple-system, sans-serif; }
    #hof-bell-btn:hover { transform: scale(1.06); }
    #hof-bell-badge { position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 999px; background: #A4262C; color: #fff; font-size: 0.65rem; font-weight: 700; display: none; align-items: center; justify-content: center; border: 2px solid var(--navy); }
  `;
  document.head.appendChild(css);

  const attach = () => {
    const actions = document.querySelector('.navbar__actions');
    if (!actions || document.getElementById('hof-bell-btn')) return;
    const bell = document.createElement('button');
    bell.id = 'hof-bell-btn';
    bell.setAttribute('aria-label', 'Notifications');
    bell.innerHTML = '🔔<span id="hof-bell-badge"></span>';
    actions.insertBefore(bell, actions.firstChild);
    bell.addEventListener('click', goToNotifications);
    refreshBellBadge();
    setInterval(refreshBellBadge, 20000);
  };

  async function goToNotifications() {
    if (typeof API === 'undefined') return;
    try {
      const me = await API.get('/api/auth/me');
      if (me && me.user) {
        const isAdmin = me.user.role === 'admin' || me.user.role === 'superadmin';
        if (isAdmin) window.location.href = './admin.html';
        else { try { sessionStorage.setItem('hof_open_tab', 'notifications'); } catch (_) {} window.location.href = './dashboard.html#notifications'; }
        return;
      }
    } catch (_) {}
    window.location.href = './login.html';
  }

  async function refreshBellBadge() {
    if (typeof API === 'undefined') return;
    try {
      const me = await API.get('/api/auth/me');
      if (!me || !me.user) return;
      const isAdmin = me.user.role === 'admin' || me.user.role === 'superadmin';
      let count = 0;
      if (isAdmin) {
        const [users, charity, loans, threads] = await Promise.all([
          API.get('/api/admin/users').catch(() => ({ users: [] })),
          API.get('/api/admin/charity-applications').catch(() => ({ applications: [] })),
          API.get('/api/admin/loan-applications').catch(() => ({ applications: [] })),
          API.get('/api/admin/chat/threads').catch(() => ({ threads: [] }))
        ]);
        count = (users.users || []).filter(u => u.role === 'user').length;
        count += (charity.applications || []).filter(a => a.status === 'submitted').length;
        count += (loans.applications || []).filter(a => a.status === 'received').length;
        count += (threads.threads || []).filter(t => t.unread > 0).length;
      } else {
        const data = await API.get('/api/user/notifications').catch(() => ({ notifications: [] }));
        count = (data.notifications || []).filter(n => !n.is_read).length;
      }
      paintBellBadge(count);
    } catch (_) {}
  }

  if (document.body) attach();
  else document.addEventListener('DOMContentLoaded', attach);
  setTimeout(attach, 500);
})();

/* ---- BLACK LIVE CHAT (arrow send, fits screen, 24h expiry) ---- */
(function buildLiveChat() {
  if (window.__hofChatBuilt) return;
  window.__hofChatBuilt = true;
  const STORAGE_KEY = 'hof_chat_thread';

  const css = document.createElement('style');
  css.textContent = `
    #hof-chat-btn { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; width: 52px; height: 52px; border-radius: 50%; background: #000; color: #C8A95E; border: 2px solid #C8A95E; box-shadow: 0 8px 22px rgba(11,31,58,0.55); cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 22px; transition: transform 200ms ease, box-shadow 200ms ease; font-family: 'Inter', -apple-system, sans-serif; }
    #hof-chat-btn:hover { transform: scale(1.06); box-shadow: 0 12px 30px rgba(0,0,0,0.65); }
    #hof-chat-btn .hof-chat-dot { position: absolute; top: 6px; right: 6px; width: 10px; height: 10px; background: #0E7C5A; border-radius: 50%; border: 2px solid #C8A95E; }

    #hof-chat-panel { position: fixed; right: 12px; bottom: 78px; z-index: 2147483000; width: min(360px, calc(100vw - 24px)); height: min(500px, calc(100dvh - 110px)); max-height: calc(100dvh - 110px); background: #000; color: #E5E5E5; border: 1px solid #C8A95E; border-radius: 16px; overflow: hidden; box-shadow: 0 18px 46px rgba(0,0,0,0.75); display: none; flex-direction: column; font-family: 'Inter', -apple-system, sans-serif; }
    #hof-chat-panel.is-open { display: flex; animation: hofFadeIn 200ms ease both; }
    @keyframes hofFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }

    .hof-chat-head { background: #000; color: #C8A95E; padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #C8A95E; flex-shrink: 0; }
    .hof-chat-head__title { font-family: 'Playfair Display', serif; font-size: 0.95rem; font-weight: 700; color: #C8A95E; }
    .hof-chat-head__sub { font-size: 0.6rem; color: #A88944; letter-spacing: 0.08em; text-transform: uppercase; }
    .hof-chat-close { color: #C8A95E; font-size: 1.3rem; line-height: 1; padding: 2px 6px; cursor: pointer; background: none; border: none; }
    .hof-chat-close:hover { color: #FDFBF7; }

    .hof-chat-sessionbar { background: #0e0e0e; color: #C8A95E; font-size: 0.65rem; padding: 5px 12px; border-bottom: 1px solid #222; letter-spacing: 0.04em; display: flex; justify-content: space-between; flex-shrink: 0; }
    .hof-chat-sessionbar.is-expired { color: #A4262C; }

    .hof-chat-body { flex: 1; overflow-y: auto; padding: 10px; background: #000; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
    .hof-msg { max-width: 86%; padding: 8px 11px; border-radius: 12px; font-size: 0.78rem; line-height: 1.45; word-wrap: break-word; position: relative; }
    .hof-msg--bot   { background: #111; color: #E5E5E5; border: 1px solid #222; align-self: flex-start; border-bottom-left-radius: 4px; }
    .hof-msg--user  { background: #C8A95E; color: #000; align-self: flex-end; border-bottom-right-radius: 4px; font-weight: 600; }
    .hof-msg--agent { background: linear-gradient(135deg,#C8A95E,#E3CB8A); color: #000; align-self: flex-start; border-bottom-left-radius: 4px; font-weight: 600; }
    .hof-msg__name { display: block; font-size: 0.58rem; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85; margin-bottom: 2px; }
    .hof-msg__time { display: block; font-size: 0.52rem; opacity: 0.6; margin-top: 3px; text-align: right; }
    .hof-msg__system { align-self: center; background: rgba(200,169,94,0.18); color: #C8A95E; font-size: 0.65rem; padding: 3px 9px; border-radius: 999px; font-weight: 600; }

    .hof-chat-typing { font-size: 0.65rem; color: #C8A95E; padding: 0 12px 4px; font-style: italic; display: none; background: #000; flex-shrink: 0; }
    .hof-chat-typing.is-on { display: block; }

    .hof-chat-input { display: flex; gap: 6px; padding: 8px; border-top: 1px solid #222; background: #000; align-items: center; flex-shrink: 0; }
    .hof-chat-input input { flex: 1; min-width: 0; padding: 9px 11px; border: 1.5px solid #222; border-radius: 999px; font-size: 0.78rem; color: #FDFBF7; background: #0a0a0a; outline: none; }
    .hof-chat-input input:focus { border-color: #C8A95E; box-shadow: 0 0 0 3px rgba(200,169,94,0.20); }
    .hof-chat-input input::placeholder { color: #777; }
    .hof-chat-input input:disabled { opacity: 0.55; }

    .hof-chat-send { width: 38px; height: 38px; border-radius: 50%; background: #C8A95E; color: #000; font-weight: 700; font-size: 1.05rem; cursor: pointer; border: none; display: inline-flex; align-items: center; justify-content: center; padding: 0; line-height: 1; flex-shrink: 0; transition: transform 150ms ease, background 150ms ease; }
    .hof-chat-send:hover { background: #E3CB8A; transform: scale(1.05); }
    .hof-chat-send:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }

    @media (max-width: 480px) {
      #hof-chat-panel { right: 8px; bottom: 72px; width: calc(100vw - 16px); height: min(460px, calc(100dvh - 96px)); max-height: calc(100dvh - 96px); }
      #hof-chat-btn { right: 10px; bottom: 10px; width: 46px; height: 46px; font-size: 19px; }
    }
  `;
  document.head.appendChild(css);

  const btn = document.createElement('button');
  btn.id = 'hof-chat-btn';
  btn.setAttribute('aria-label', 'Open chat');
  btn.innerHTML = '💬<span class="hof-chat-dot"></span>';

  const panel = document.createElement('div');
  panel.id = 'hof-chat-panel';
  panel.innerHTML = `
    <div class="hof-chat-head">
      <div><div class="hof-chat-head__title">Live Chat</div><div class="hof-chat-head__sub">Tyler Perry Hope &amp; Foundation</div></div>
      <button class="hof-chat-close" aria-label="Close">×</button>
    </div>
    <div class="hof-chat-sessionbar" id="hof-chat-sessionbar">
      <span id="hof-chat-session-text">Session: 24 hours</span>
      <span id="hof-chat-session-time"></span>
    </div>
    <div class="hof-chat-body" id="hof-chat-body"></div>
    <div class="hof-chat-typing" id="hof-chat-typing">Tom is typing…</div>
    <div class="hof-chat-input">
      <input type="text" id="hof-chat-input" placeholder="Type your message…" maxlength="1000">
      <button class="hof-chat-send" id="hof-chat-send" aria-label="Send message">➤</button>
    </div>
  `;

  const mount = () => { if (document.getElementById('hof-chat-btn')) return; document.body.appendChild(btn); document.body.appendChild(panel); wire(); };
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  function wire() {
    const body = panel.querySelector('#hof-chat-body');
    const typing = panel.querySelector('#hof-chat-typing');
    const input = panel.querySelector('#hof-chat-input');
    const sendBtn = panel.querySelector('#hof-chat-send');
    const closeBtn = panel.querySelector('.hof-chat-close');
    const sessionText = panel.querySelector('#hof-chat-session-text');
    const sessionTime = panel.querySelector('#hof-chat-session-time');
    const sessionBar = panel.querySelector('#hof-chat-sessionbar');

    let threadId = null, pollTimer = null, lastId = 0;
    let greeted = false, askedAgent = false, agentRequested = false;
    let renderedIds = {};
    let expired = false;

    function scrollBottom() { body.scrollTop = body.scrollHeight; }
    function open() { panel.classList.add('is-open'); scrollBottom(); }
    function close() { panel.classList.remove('is-open'); }
    function toggle() { panel.classList.contains('is-open') ? close() : open(); }

    let chatBtnTaps = [];
    const CHAT_TAP_THRESHOLD = 1200;
    btn.addEventListener('click', (e) => {
      const now = Date.now();
      chatBtnTaps.push(now);
      chatBtnTaps = chatBtnTaps.filter(t => now - t <= CHAT_TAP_THRESHOLD);
      if (chatBtnTaps.length >= 3) { chatBtnTaps = []; e.preventDefault(); e.stopPropagation(); window.location.href = './admin.html'; return; }
      toggle();
    });

    closeBtn.addEventListener('click', close);

    function escapeHtml(s) { return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
    function timeNow() { return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

    function addMsg(msg) {
      const key = msg.id || (msg._k || (msg._k = Math.random().toString(36).slice(2)));
      if (renderedIds[key]) return;
      renderedIds[key] = true;
      if (msg.sender === 'system') {
        const el = document.createElement('div'); el.className = 'hof-msg__system'; el.textContent = msg.body; body.appendChild(el);
      } else {
        const el = document.createElement('div');
        const cls = msg.sender === 'user' ? 'hof-msg--user' : msg.sender === 'agent' ? 'hof-msg--agent' : 'hof-msg--bot';
        el.className = 'hof-msg ' + cls;
        const name = msg.sender === 'user' ? 'You' : msg.sender === 'agent' ? (msg.sender_name || 'Adam') : (msg.sender_name || 'Tom');
        const t = msg.time || timeNow();
        el.innerHTML = `<span class="hof-msg__name">${escapeHtml(name)}</span>${escapeHtml(msg.body)}<span class="hof-msg__time">${escapeHtml(t)}</span>`;
        body.appendChild(el);
      }
      scrollBottom();
    }
    function showTyping(on, who) { typing.textContent = (who || 'Tom') + ' is typing…'; typing.classList.toggle('is-on', !!on); }

    const MSG_HELLO = "Hi, I'm Tom, how can I help you?";
    const MSG_ASK = "Would you like to talk to a live agent?";
    const MSG_SOON = "An agent will be with you shortly.";
    const MSG_ENDED = "This chat session has ended (24 hours). Starting a new session…";

    function looksLikeYes(text) { return /\b(yes|yeah|yep|sure|ok|okay|please|agent|live\s*agent|human|talk|speak|connect|representative|someone)\b/i.test(text || ''); }

    function nextBotReply(userText) {
      if (agentRequested) return null;
      if (!greeted) { greeted = true; return { who: 'Tom', body: MSG_HELLO }; }
      if (askedAgent && looksLikeYes(userText)) { agentRequested = true; return { who: 'Tom', body: MSG_SOON }; }
      if (!askedAgent) { askedAgent = true; return { who: 'Tom', body: MSG_ASK }; }
      agentRequested = true;
      return { who: 'Tom', body: MSG_SOON };
    }

    function setSessionBar(hoursLeft, isExpired) {
      if (!sessionBar) return;
      if (isExpired) { sessionBar.classList.add('is-expired'); sessionText.textContent = 'Chat session ended'; sessionTime.textContent = '24h passed'; return; }
      sessionBar.classList.remove('is-expired');
      sessionText.textContent = 'Session: 24 hours';
      if (hoursLeft > 0) { const h = Math.floor(hoursLeft); const m = Math.round((hoursLeft - h) * 60); sessionTime.textContent = h > 0 ? `${h}h ${m}m left` : `${m}m left`; }
      else sessionTime.textContent = '';
    }

    async function resetThread() {
      threadId = null; lastId = 0; renderedIds = {}; body.innerHTML = '';
      expired = false; greeted = false; askedAgent = false; agentRequested = false;
      input.disabled = false; sendBtn.disabled = false;
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    }

    async function loadThread() {
      if (!threadId || typeof API === 'undefined') return;
      try {
        const data = await API.get(`/api/chat/thread/${threadId}`);
        const msgs = data.messages || [];
        if (data.thread && data.thread.status === 'closed') { expired = true; setSessionBar(0, true); input.disabled = true; sendBtn.disabled = true; }
        else setSessionBar(data.hours_left || 0, false);
        msgs.forEach(m => {
          if (m.id > lastId) {
            if (m.sender === 'agent' && m.body === 'Live agent added') { addMsg({ id: 'sys-' + m.id, sender: 'system', body: 'Live agent joined — Adam' }); agentRequested = true; }
            else if (m.sender === 'agent') addMsg({ id: m.id, sender: 'agent', sender_name: 'Adam', body: m.body, time: m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : timeNow() });
            else addMsg({ id: m.id, sender: m.sender, sender_name: m.sender_name || (m.sender === 'user' ? 'You' : 'Tom'), body: m.body, time: m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : timeNow() });
            lastId = m.id;
          }
        });
      } catch (_) {}
    }
    function startPolling() { if (pollTimer) return; pollTimer = setInterval(loadThread, 2500); }

    async function sendMessage() {
      const text = input.value.trim();
      if (!text) return;
      const savedFocus = document.activeElement === input;
      input.value = '';
      addMsg({ sender: 'user', body: text, time: timeNow() });

      if (expired) { addMsg({ sender: 'system', body: MSG_ENDED }); await resetThread(); addMsg({ sender: 'adam', sender_name: 'Tom', body: MSG_HELLO, time: timeNow() }); greeted = true; }

      if (typeof API === 'undefined') {
        const r = nextBotReply(text);
        if (!r) { if (savedFocus) input.focus(); return; }
        showTyping(true, r.who);
        setTimeout(() => { showTyping(false); addMsg({ sender: 'adam', sender_name: r.who, body: r.body, time: timeNow() }); if (savedFocus) input.focus(); }, 700);
        return;
      }

      sendBtn.disabled = true;
      try {
        if (!threadId) {
          const start = await API.post('/api/chat/start', {});
          threadId = start.thread_id;
          try { localStorage.setItem(STORAGE_KEY, String(threadId)); } catch (_) {}
          await loadThread();
        }
        try { await API.post(`/api/chat/thread/${threadId}/message`, { body: text }); }
        catch (sendErr) {
          if (sendErr && sendErr.status === 410) {
            addMsg({ sender: 'system', body: MSG_ENDED });
            await resetThread();
            const start = await API.post('/api/chat/start', {});
            threadId = start.thread_id;
            try { localStorage.setItem(STORAGE_KEY, String(threadId)); } catch (_) {}
            await loadThread();
            addMsg({ sender: 'adam', sender_name: 'Tom', body: MSG_HELLO, time: timeNow() });
            greeted = true;
            await API.post(`/api/chat/thread/${threadId}/message`, { body: text });
          } else { throw sendErr; }
        }
        await loadThread();
        try {
          const t = await API.get(`/api/chat/thread/${threadId}`);
          const messages = t.messages || [];
          const last = messages[messages.length - 1];
          const lastSender = last ? last.sender : null;
          if (lastSender !== 'adam' && lastSender !== 'agent') {
            const r = nextBotReply(text);
            if (r) { showTyping(true, r.who); setTimeout(() => { showTyping(false); addMsg({ sender: 'adam', sender_name: r.who, body: r.body, time: timeNow() }); if (savedFocus) input.focus(); }, 700); }
          }
        } catch (_) {}
      } catch (err) {
        const r = nextBotReply(text);
        if (r) { showTyping(true, r.who); setTimeout(() => { showTyping(false); addMsg({ sender: 'adam', sender_name: r.who, body: r.body, time: timeNow() }); if (savedFocus) input.focus(); }, 700); }
      } finally { sendBtn.disabled = false; if (savedFocus) input.focus(); }
    }

    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });

    (async function restore() {
      let stored = null;
      try { stored = localStorage.getItem(STORAGE_KEY); } catch (_) {}
      if (!stored || typeof API === 'undefined') return;
      threadId = stored;
      try {
        const data = await API.get(`/api/chat/thread/${threadId}`);
        if (data.thread && data.thread.status === 'closed') { await resetThread(); return; }
        await loadThread();
        startPolling();
      } catch (_) { threadId = null; try { localStorage.removeItem(STORAGE_KEY); } catch (_) {} }
    })();

    btn.addEventListener('click', () => { if (threadId && !expired) startPolling(); });
    btn.addEventListener('click', () => {
      if (greeted) return;
      greeted = true;
      if (body.children.length === 0) addMsg({ sender: 'adam', sender_name: 'Tom', body: MSG_HELLO, time: nowTime() });
    });
  }
})();

/* ---- PAGE INIT ---- */
document.addEventListener('DOMContentLoaded', async () => {
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', () => { links.classList.toggle('is-open'); });
    links.querySelectorAll('a').forEach(a => { a.addEventListener('click', () => links.classList.remove('is-open')); });
  }
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const revealEls = document.querySelectorAll('.reveal');
  if (revealEls.length) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } });
      }, { threshold: 0.12 });
      revealEls.forEach(el => io.observe(el));
    } else { revealEls.forEach(el => el.classList.add('is-visible')); }
  }

  if (typeof API !== 'undefined') {
    await loadAnnouncement();
    await loadContactInfo();
    await refreshNavAuthState();
  }
});

function nowTime() { return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

async function loadAnnouncement() {
  const box = document.getElementById('announcement');
  if (!box) return;
  try {
    const data = await API.get('/api/public/announcement');
    if (data && data.announcement && data.announcement.title) {
      const a = data.announcement;
      box.innerHTML = `<strong>${esc(a.title)}</strong> — ${esc(a.body || '')}`;
      box.classList.remove('hidden');
    }
  } catch (_) {}
}

async function loadContactInfo() {
  try {
    const data = await API.get('/api/public/contact');
    const info = data.contact || {};
    const set = (id, value) => { const el = document.getElementById(id); if (el && value) el.textContent = value; };
    set('contactEmail', info.email);
    set('contactPhone', info.phone);
    set('contactAddress', info.address);
    const fc = document.getElementById('footerContact');
    if (fc) {
      const parts = [];
      parts.push(`Email: ${info.email || 'tylerperrystudioff@gmail.com'}`);
      parts.push(`Phone: ${info.phone || '7788638262'}`);
      parts.push(`Address: ${info.address || '1 Tyler Perry Studio Way, Atlanta, GA 30310'}`);
      fc.innerHTML = parts.map(esc).join('<br>');
    }
  } catch (_) {}
}

async function refreshNavAuthState() {
  try {
    const me = await API.get('/api/auth/me');
    if (!me || !me.user) return;
    const isAdmin = me.user.role === 'admin' || me.user.role === 'superadmin';
    const replace = (id, html) => { const el = document.getElementById(id); if (el) el.outerHTML = html; };
    const dashHref = isAdmin ? './admin.html' : './dashboard.html';
    const dashLabel = isAdmin ? 'Admin' : 'Dashboard';
    replace('navLogin', `<a href="${dashHref}" class="btn btn--outline-light btn--sm" id="navLogin">${dashLabel}</a>`);
    replace('navRegister', `<button class="btn btn--primary btn--sm" id="navRegister" onclick="logoutAndRedirect()">Log Out</button>`);
    replace('navLoginDesktop', `<a href="${dashHref}" class="btn btn--outline-light btn--sm" id="navLoginDesktop">${dashLabel}</a>`);
    replace('navRegisterDesktop', `<button class="btn btn--primary btn--sm" id="navRegisterDesktop" onclick="logoutAndRedirect()">Log Out</button>`);
  } catch (_) {}
}

async function logoutAndRedirect() {
  try { await API.post('/api/auth/logout', {}); } catch (_) {}
  if (typeof HOF !== 'undefined') HOF.forgetRemembered();
  try { sessionStorage.removeItem('hof_admin_passcode'); } catch (_) {}
  window.location.href = './login.html';
}