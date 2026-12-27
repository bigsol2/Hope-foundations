/* ============================================================
   chat-widget.js — Compatibility stub
   The floating live chat is built into main.js now.
   This file exists only so old <script> tags don't 404.
   ============================================================ */
(function() {
  if (window.__hofChatBuilt) return;
  /* If main.js is loaded first (normal case), it already built the chat.
     If for some reason main.js didn't load, we gently note it — no UI break. */
  console.warn('[chat-widget] main.js is responsible for the floating chat.');
})();