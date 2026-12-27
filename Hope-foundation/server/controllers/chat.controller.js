/* ============================================================
   controllers/chat.controller.js
   Live chat: user + admin
   - Initial greeting: "Hi, I'm Tom, how can I help you?"
   - After user reply: "Would you like to talk to a live agent?"
   - After user says yes: "An agent will be with you shortly." (then silent)
   - Admin joins as "Tom" (system note)
   - Admin replies display as "Adam" to the user
   ============================================================ */

const { run, get, all } = require('../database');
const { str } = require('../middleware/validate');
const auditService = require('../services/audit.service');
const adminAlert = require('../services/adminAlert.service');

const AGENT_NAME = 'Tom';

function looksLikeYes(text) {
  return /\b(yes|yeah|yep|sure|ok|okay|please|agent|live\s*agent|human|talk|speak|connect|representative|someone)\b/i.test(text || '');
}

function startThread(req, res, next) {
  try {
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
    const threadId = parseInt(req.params.threadId, 10);
    const body = str(req.body.body, 4000);
    if (!Number.isFinite(threadId)) return res.status(400).json({ message: 'Invalid thread.' });
    if (!body) return res.status(400).json({ message: 'Message is empty.' });

    const thread = get('SELECT * FROM chat_threads WHERE id = ?', [threadId]);
    if (!thread) return res.status(404).json({ message: 'Thread not found.' });

    run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
      [threadId, 'user', thread.visitor_name || 'Guest', body]);
    run("UPDATE chat_threads SET updated_at = datetime('now') WHERE id = ?", [threadId]);

    /* Exact 3-step bot flow based on message count. If an agent has joined,
       the bot does not send anything (admin replies will follow). */
    if (thread.status !== 'with_agent') {
      const userCount = get("SELECT COUNT(*) AS c FROM chat_messages WHERE thread_id = ? AND sender = 'user'", [threadId]).c;
      const botCount  = get("SELECT COUNT(*) AS c FROM chat_messages WHERE thread_id = ? AND sender = 'adam'", [threadId]).c;

      if (userCount === 1 && botCount === 1) {
        /* first user message after greeting → ask about agent */
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'Would you like to talk to a live agent?']);
      } else if (userCount >= 2 && botCount === 2 && looksLikeYes(body)) {
        /* user said yes → confirm shortly */
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'An agent will be with you shortly.']);
        adminAlert.alert('Chat: user requested live agent',
          `Thread #${threadId}\nFrom: ${thread.visitor_name || 'Guest'}\n\n"${body}"`);
      } else if (userCount >= 2 && botCount === 2 && !looksLikeYes(body)) {
        /* user wrote something else → ask again once */
        run('INSERT INTO chat_messages (thread_id, sender, sender_name, body) VALUES (?, ?, ?, ?)',
          [threadId, 'adam', AGENT_NAME, 'Would you like to talk to a live agent?']);
      } else if (botCount < 2) {
        /* safety fallback → confirm shortly */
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

function adminListThreads(req, res, next) {
  try {
    const rows = all(`
      SELECT t.*,
        (SELECT body FROM chat_messages WHERE thread_id = t.id ORDER BY id DESC LIMIT 1) AS last_message,
        (SELECT COUNT(*) FROM chat_messages WHERE thread_id = t.id AND sender = 'user' AND is_read = 0) AS unread
      FROM chat_threads t
      ORDER BY t.updated_at DESC LIMIT 200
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