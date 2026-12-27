/* ============================================================
   controllers/chat.controller.js
   Live chat: 24-hour expiry (no deletion — threads are closed
   but never removed; messages remain readable by admin forever)
   ============================================================ */

const { run, get, all } = require('../database');
const { str } = require('../middleware/validate');
const auditService = require('../services/audit.service');
const adminAlert = require('../services/adminAlert.service');

const AGENT_NAME = 'Tom';
const CHAT_EXPIRY_HOURS = 24;

function looksLikeYes(text) {
  return /\b(yes|yeah|yep|sure|ok|okay|please|agent|live\s*agent|human|talk|speak|connect|representative|someone)\b/i.test(text || '');
}

/* Auto-close any open thread whose last update is older than 24 hours.
   IMPORTANT: nothing is deleted — only status changes to 'closed'. */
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

    const welcome = "Hi, I'm Tom, how can I help you?";
    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'adam', AGENT_NAME, welcome]);

    auditService.log(req, 'chat.start', 'chat_thread', threadId, { visitor_name, visitor_email });
    adminAlert.alert('New live chat started',
      `Visitor: ${visitor_name}\nEmail: ${visitor_email || '—'}\nThread: #${threadId}`);

    res.status(201).json({ thread_id: threadId });
  } catch (err) { next(err); }
}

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

    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'user', thread.visitor_name || 'Guest', body]);
    run("UPDATE chat_threads SET updated_at = datetime('now') WHERE id = ?", [threadId]);

    if (thread.status !== 'with_agent') {
      const userCount = get("SELECT COUNT(*) AS c FROM chat_messages WHERE thread_id = ? AND sender = 'user'", [threadId]).c;
      const botCount  = get("SELECT COUNT(*) AS c FROM chat_messages WHERE thread_id = ? AND sender = 'adam'", [threadId]).c;

      if (userCount === 1 && botCount === 1) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'Would you like to talk to a live agent?']);
      } else if (userCount >= 2 && botCount === 2 && looksLikeYes(body)) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'An agent will be with you shortly.']);
        adminAlert.alert('Chat: user requested live agent',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n"${body}"`);
      } else if (userCount >= 2 && botCount === 2 && !looksLikeYes(body)) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'Would you like to talk to a live agent?']);
      } else if (botCount < 2) {
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'An agent will be with you shortly.']);
        adminAlert.alert('Chat: new message', `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
      }
    } else {
      adminAlert.alert('New chat message', `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n${body}`);
    }

    res.json({ message: 'sent' });
  } catch (err) { next(err); }
}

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

    /* Compute how many hours remain before the thread expires */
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
      run("UPDATE chat_threads SET status = 'with_agent', agent_name = ?, updated_at = datetime('now') WHERE id = ?",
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
    run("UPDATE chat_threads SET updated_at = datetime('now') WHERE id = ?", [threadId]);
    res.json({ message: 'sent' });
  } catch (err) { next(err); }
}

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