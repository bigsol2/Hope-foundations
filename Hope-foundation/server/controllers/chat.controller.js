/* ============================================================
   controllers/chat.controller.js
   - Normal chat: Tom bot — once-only greeting → ask → shortly → silent
   - Membership chat (mode=membership): no bot, with_agent right away
   - Threads stay open FOREVER — no auto-close, no delete
   - Admin can archive (hide) manually — nothing deleted
   - Every message and thread is permanent in the DB
   ============================================================ */

const { run, get, all } = require('../database');
const { str } = require('../middleware/validate');
const auditService = require('../services/audit.service');
const adminAlert = require('../services/adminAlert.service');

const AGENT_NAME = 'Tom';

function looksLikeYes(text) {
  return /\b(yes|yeah|yep|sure|ok|okay|please|agent|live\s*agent|human|talk|speak|connect|representative|someone)\b/i.test(text || '');
}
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
    const mode = str(req.body.mode, 20);
    const isMembership = mode === 'membership';
    const userId = req.user ? req.user.id : null;
    const visitor_name  = str(req.body.name, 120) || (req.user ? req.user.full_name : 'Guest');
    const visitor_email = str(req.body.email, 160) || (req.user ? req.user.email : null);

    let threadId;

    if (isMembership) {
      const r = run(
        "INSERT INTO chat_threads (user_id, visitor_name, visitor_email, status, agent_name, last_activity_at, updated_at) VALUES (?, ?, ?, 'with_agent', ?, datetime('now'), datetime('now'))",
        [userId, visitor_name, visitor_email, AGENT_NAME]
      );
      threadId = r.lastInsertRowid;
      run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
        [threadId, 'agent', AGENT_NAME, 'Live agent added']);
    } else {
      const r = run(
        "INSERT INTO chat_threads (user_id, visitor_name, visitor_email, status, last_activity_at, updated_at) VALUES (?, ?, ?, 'open', datetime('now'), datetime('now'))",
        [userId, visitor_name, visitor_email]
      );
      threadId = r.lastInsertRowid;
      run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
        [threadId, 'adam', AGENT_NAME, "Hi, I'm Tom, how can I help you?"]);
    }

    auditService.log(req, isMembership ? 'chat.start.membership' : 'chat.start',
      'chat_thread', threadId, { visitor_name, visitor_email, mode });
    adminAlert.alert(isMembership ? 'New membership live chat started' : 'New live chat started',
      `Visitor: ${visitor_name}\nEmail: ${visitor_email || '—'}\nThread: #${threadId}\nMode: ${isMembership ? 'membership (free chat)' : 'normal (bot)'}`);

    res.status(201).json({ thread_id: threadId });
  } catch (err) { next(err); }
}

/* ---------- User sends a message ---------- */
function postMessage(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    const body = str(req.body.body, 4000);
    if (!Number.isFinite(threadId)) return res.status(400).json({ message: 'Invalid thread.' });
    if (!body) return res.status(400).json({ message: 'Message is empty.' });

    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });

    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'user', thread.visitor_name || 'Guest', body]);
    run("UPDATE chat_threads SET updated_at = datetime('now'), last_activity_at = datetime('now') WHERE id = ?", [threadId]);

    /* Normal chat — Tom bot runs once per phase */
    if (thread.status !== 'with_agent') {
      const asked   = hasBotAskedAgent(threadId);
      const shortly = hasBotSaidShortly(threadId);

      if (shortly) {
        adminAlert.alert('New chat message (bot silent)',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
        return res.json({ message: 'sent' });
      }
      if (!asked) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'Would you like to talk to a live agent?']);
        adminAlert.alert('New chat message',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
        return res.json({ message: 'sent' });
      }
      if (asked && !shortly && looksLikeYes(body)) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'An agent will be with you shortly.']);
        adminAlert.alert('Chat: user requested live agent',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n"${body}"`);
        return res.json({ message: 'sent' });
      }
      adminAlert.alert('New chat message',
        `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
    } else {
      adminAlert.alert('New chat message',
        `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
    }

    res.json({ message: 'sent' });
  } catch (err) { next(err); }
}

/* ---------- Get a thread ---------- */
function getThread(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });
    const messages = all(
      'SELECT id, sender, sender_name, body, created_at FROM chat_messages WHERE thread_id = ? ORDER BY id ASC',
      [threadId]
    );
    res.json({ thread, messages });
  } catch (err) { next(err); }
}

/* ---------- Admin list threads (all — never deleted) ---------- */
function adminListThreads(req, res, next) {
  try {
    const includeArchived = req.query.archived === '1';
    const rows = all(`
      SELECT t.*,
        (SELECT body FROM chat_messages WHERE thread_id = t.id ORDER BY id DESC LIMIT 1) AS last_message,
        (SELECT COUNT(*) FROM chat_messages WHERE thread_id = t.id AND sender = 'user' AND is_read = 0) AS unread,
        (SELECT COUNT(*) FROM chat_messages WHERE thread_id = t.id) AS message_count
      FROM chat_threads t
      ${includeArchived ? '' : 'WHERE t.is_archived = 0'}
      ORDER BY t.last_activity_at DESC, t.updated_at DESC
      LIMIT 500
    `);
    res.json({ threads: rows });
  } catch (err) { next(err); }
}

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

function adminJoin(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });
    if (thread.status !== 'with_agent') {
      run("UPDATE chat_threads SET status = 'with_agent', agent_name = ?, updated_at = datetime('now'), last_activity_at = datetime('now') WHERE id = ?",
        [AGENT_NAME, threadId]);
      run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
        [threadId, 'agent', AGENT_NAME, 'Live agent added']);
    }
    auditService.log(req, 'chat.agent_join', 'chat_thread', threadId);
    res.json({ message: 'Joined as live agent.', agent_name: AGENT_NAME });
  } catch (err) { next(err); }
}

function adminSendMessage(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    const body = str(req.body.body, 4000);
    if (!body) return res.status(400).json({ message: 'Message is empty.' });
    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });
    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'agent', 'Adam', body]);
    run("UPDATE chat_threads SET updated_at = datetime('now'), last_activity_at = datetime('now') WHERE id = ?", [threadId]);
    res.json({ message: 'sent' });
  } catch (err) { next(err); }
}

/* Manual close — admin action only, never automatic */
function adminClose(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    run("UPDATE chat_threads SET status = 'closed', updated_at = datetime('now'), last_activity_at = datetime('now') WHERE id = ?", [threadId]);
    res.json({ message: 'closed' });
  } catch (err) { next(err); }
}

/* Manual archive — hides thread from active list but never deletes it */
function adminArchive(req, res, next) {
  try {
    const threadId = parseInt(req.params.threadId, 10);
    run("UPDATE chat_threads SET is_archived = 1, updated_at = datetime('now') WHERE id = ?", [threadId]);
    auditService.log(req, 'chat.archive', 'chat_thread', threadId);
    res.json({ message: 'archived' });
  } catch (err) { next(err); }
}

module.exports = {
  startThread, postMessage, getThread,
  adminListThreads, adminGetThread, adminJoin, adminSendMessage, adminClose, adminArchive
};