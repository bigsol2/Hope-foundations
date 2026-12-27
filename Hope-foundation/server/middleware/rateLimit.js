/* ============================================================
   middleware/rateLimit.js — In-memory rate limiter
   ============================================================ */

function rateLimit({ windowMs = 60_000, max = 60, message = 'Too many requests. Please try again later.' } = {}) {
  const hits = new Map();
  
  setInterval(() => {
    const now = Date.now();
    for (const [key, arr] of hits.entries()) {
      const fresh = arr.filter(t => t > now - windowMs);
      if (fresh.length) hits.set(key, fresh);
      else hits.delete(key);
    }
  }, windowMs).unref?.();
  
  return (req, res, next) => {
    const key = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();
    const arr = (hits.get(key) || []).filter(t => t > now - windowMs);
    if (arr.length >= max) {
      res.setHeader('Retry-After', Math.ceil(windowMs / 1000));
      return res.status(429).json({ message });
    }
    arr.push(now);
    hits.set(key, arr);
    next();
  };
}

module.exports = {
  rateLimit,
  loginLimiter: rateLimit({ windowMs: 15 * 60_000, max: 20, message: 'Too many login attempts. Please wait 15 minutes.' }),
  registerLimiter: rateLimit({ windowMs: 60 * 60_000, max: 10, message: 'Too many registration attempts. Please try later.' }),
  formLimiter: rateLimit({ windowMs: 60 * 60_000, max: 15, message: 'Too many submissions. Please try again later.' }),
  trackingLimiter: rateLimit({ windowMs: 60_000, max: 30, message: 'Too many lookups. Please slow down.' }),
  forgotLimiter: rateLimit({ windowMs: 60 * 60_000, max: 5, message: 'Too many password reset requests. Please try later.' })
};