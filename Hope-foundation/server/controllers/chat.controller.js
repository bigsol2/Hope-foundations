/* ============================================================
   controllers/chat.controller.js
   Live chat with STRICT once-only bot flow per thread:
   1. "Hi, I'm Tom, how can I help you?"           (on thread start)
   2. "Would you like to talk to a live agent?"    (after 1st user msg)
   3. "An agent will be with you shortly."         (after user says yes)
   After step 3 the bot sends NOTHING again on that thread.
   24h expiry — expired threads are closed, never deleted.
   ============================================================ */

const { run, get, all } = require('../database');
const { str } = require('../middleware/validate');
const auditService = require('../services/audit.service');
const adminAlert = require('../services/adminAlert.service');

const AGENT_NAME = 'Tom';
const CHAT_EXPIRY_HOURS = 24;

/* ---------- Close expired threads (24h) — never deletes anything ---------- */
function closeExpiredThreads() {
  try {
    run(
      `UPDATE chat_threads
         SET status = 'closed', updated_at = datetime('now')
       WHERE status IN ('open','with_agent')
         AND datetime(updated_at) <= datetime('now', ?)`,
      [`-${CHAT_EXPIRY_HOURS} hours`]
    );
  } catch (_) {}
}

/* ---------- Yes-detection ---------- */
function looksLikeYes(text) {
  return /\b(yes|yeah|yep|sure|ok|okay|please|agent|live\s*agent|human|talk|speak|connect|representative|someone)\b/i.test(text || '');
}

/* ---------- Bot state helpers ----------
   These read the exact bot messages already stored on the thread
   so the flow is guaranteed once-only. */
function hasBotAskedAgent(threadId) {
  return !!get(
    "SELECT 1 FROM chat_messages WHERE thread_id = ? AND sender = 'adam' AND body = 'Would you like to talk to a live agent?' LIMIT 1",
    [threadId]
  );
}
function hasBotSaidShortly(threadId) {
  return !!get(
    "SELECT 1 FROM chat_messages WHERE thread_id = ? AND sender = 'adam' AND body = 'An agent will be with you shortly.' LIMIT 1",
    [threadId]
  );
}

/* ---------- Start a new chat thread ---------- */
function startThread(req, res, next) {
  try {
    closeExpiredThreads();

    const userId = req.user ? req.user.id : null;
    const visitor_name  = str(req.body.name, 120) || (req.user ? req.user.full_name : 'Guest');
    const visitor_email = str(req.body.email, 160) || (req.user ? req.user.email : null);

    const r = run(
      "INSERT INTO chat_threads (user_id, visitor_name, visitor_email, status, updated_at) VALUES (?, ?, ?, 'open', datetime('now'))",
      [userId, visitor_name, visitor_email]
    );
    const threadId = r.lastInsertRowid;

    /* First bot message — greeting (once) */
    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'adam', AGENT_NAME, "Hi, I'm Tom, how can I help you?"]);

    auditService.log(req, 'chat.start', 'chat_thread', threadId, { visitor_name, visitor_email });
    adminAlert.alert('New live chat started',
      `Visitor: ${visitor_name}\nEmail: ${visitor_email || '—'}\nThread: #${threadId}`);

    res.status(201).json({ thread_id: threadId });
  } catch (err) { next(err); }
}

/* ---------- User sends a message ---------- */
function postMessage(req, res, next) {
  try {
    closeExpiredThreads();

    const threadId = parseInt(req.params.threadId, 10);
    const body = str(req.body.body, 4000);
    if (!Number.isFinite(threadId)) return res.status(400).json({ message: 'Invalid thread.' });
    if (!body) return res.status(400).json({ message: 'Message is empty.' });

    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });

    if (thread.status === 'closed') {
      return res.status(410).json({ message: 'This chat session has ended. Please start a new chat.' });
    }

    /* Save the user's message */
    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'user', thread.visitor_name || 'Guest', body]);
    run("UPDATE chat_threads SET updated_at = datetime('now') WHERE id = ?", [threadId]);

    /* ---- Bot logic: strictly once per thread ---- */
    if (thread.status !== 'with_agent') {

      const askedAgent   = hasBotAskedAgent(threadId);
      const saidShortly  = hasBotSaidShortly(threadId);

      /* If we already said "shortly" — bot stays completely silent forever */
      if (saidShortly) {
        /* Only notify admin if a live agent is not in the thread yet */
        adminAlert.alert('New chat message (waiting for agent)',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
        return res.json({ message: 'sent' });
      }

      /* If we haven't asked yet — ask exactly once */
      if (!askedAgent) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'Would you like to talk to a live agent?']);
        /* Also alert admin in case they want to jump in early */
        adminAlert.alert('New chat message',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
        return res.json({ message: 'sent' });
      }

      /* We have asked but not said "shortly" yet → if user says yes, say shortly (once) */
      if (askedAgent && !saidShortly && looksLikeYes(body)) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'An agent will be with you shortly.']);
        adminAlert.alert('Chat: user requested live agent',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n"${body}"`);
        return res.json({ message: 'sent' });
      }

      /* If we have asked and user did NOT say yes → bot stays silent.
         Admin still gets the alert so they can join. */
      adminAlert.alert('New chat message',
        `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
    } else {
      /* A live agent is already in the thread → just alert admin */
      adminAlert.alert('New chat message',
        `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
    }

    res.json({ message: 'sent' });
  } catch (err) { next(err); }
}

/* ---------- Get a thread (with hours-left calculation) ---------- */
function getThread(req, res, next) {
  try {
    closeExpiredThreads();

    const threadId = parseInt(req.params.threadId, 10);
    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });
    const messages = all(
      'SELECT id, sender, sender_name, body, created_at FROM chat_messages WHERE thread_id = ? ORDER BY id ASC',
      [threadId]
    );

    let hoursLeft = 0;
    try {
      const updated = new Date(thread.updated_at).getTime();
      const elapsedHours = (Date.now() - updated) / (1000 * 60 * 60);
      hoursLeft = Math.max(0, CHAT_EXPIRY_HOURS - elapsedHours);
    } catch (_) {}

    res.json({
      thread,
      messages,
      expiry_hours: CHAT_EXPIRY_HOURS,
      hours_left: Number(hoursLeft.toFixed(2))
    });
  } catch (err) { next(err); }
}

/* ---------- Admin: list threads (never loses any) ---------- */
function adminListThreads(req, res, next) {
  try {
    closeExpiredThreads();
    const rows = all(`
      SELECT t.*,
        (SELECT body FROM chat_messages WHERE thread_id = t.id ORDER BY id DESC LIMIT 1) AS last_message,
        (SELECT COUNT(*) FROM chat_messages WHERE thread_id = t.id AND sender = 'user' AND is_read = 0) AS unread
      FROM chat_threads t
      ORDER BY t.updated_at DESC LIMIT 500
    `);
    res.json({ threads: rows });
  } catch (err) { next(err); }
}

/* ---------- Admin: get one thread ---------- */
function adminGetThread(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });
    const messages = all(
      'SELECT id, sender, sender_name, body, created_at FROM chat_messages WHERE thread_id = ? ORDER BY id ASC',
      [threadId]
    );
    run("UPDATE chat_messages SET is_read = 1 WHERE thread_id = ? AND sender = 'user'", [threadId]);
    res.json({ thread, messages });
  } catch (err) { next(err); }
}

/* ---------- Admin: join as live agent (displays as "Live agent joined") ---------- */
function adminJoin(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });

    if (thread.status !== 'with_agent') {
      run("UPDATE chat_threads SET status = 'with_agent', agent_name = ?, updated_at = datetime('now') WHERE id = ?",
        [AGENT_NAME, threadId]);
      run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
        [threadId, 'agent', AGENT_NAME, 'Live agent added']);
    }
    auditService.log(req, 'chat.agent_join', 'chat_thread', threadId);
    res.json({ message: 'Joined as live agent.', agent_name: AGENT_NAME });
  } catch (err) { next(err); }
}

/* ---------- Admin: send reply (shows as Adam to the user) ---------- */
function adminSendMessage(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    const body = str(req.body.body, 4000);
    if (!body) return res.status(400).json({ message: 'Message is empty.' });
    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });

    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'agent', 'Adam', body]);
    run("UPDATE chat_threads SET updated_at = datetime('now') WHERE id = ?", [threadId]);
    res.json({ message: 'sent' });
  } catch (err) { next(err); }
}

/* ---------- Admin: close a thread ---------- */
function adminClose(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    run("UPDATE chat_threads SET status = 'closed', updated_at = datetime('now') WHERE id = ?", [threadId]);
    res.json({ message: 'closed' });
  } catch (err) { next(err); }
}

module.exports = {
  startThread, postMessage, getThread,
  adminListThreads, adminGetThread, adminJoin, adminSendMessage, adminClose
};