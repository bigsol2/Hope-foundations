/* ============================================================
   server.js — Express entry point
   - Location-safe PUBLIC_URL fallback
   - Safe CORS defaults
   ============================================================ */

require('dotenv').config();

const path = require('path');
const fs = require('fs');
const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');

const { runMigrations, DB_PATH } = require('./database');
const errorHandler = require('./middleware/errorHandler');

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

runMigrations();

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  crossOriginResourcePolicy: { policy: 'same-site' }
}));

const corsOrigins = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true;
app.use(cors({ origin: corsOrigins, credentials: true }));

app.use((req, res, next) => {
  res.locals.baseUrl = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  next();
});

app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'tyler-perry-hope-foundation', region: process.env.RENDER_REGION || 'local', time: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/charity', require('./routes/charity.routes'));
app.use('/api/loans', require('./routes/loan.routes'));
app.use('/api/user', require('./routes/user.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/tracking', require('./routes/tracking.routes'));
app.use('/api/contact', require('./routes/contact.routes'));
app.use('/api/public', require('./routes/public.routes'));
app.use('/api/chat', require('./routes/chat.routes'));

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));

app.get(/^\/(?!api\/).*/, (req, res, next) => {
  const notFound = path.join(PUBLIC_DIR, '404.html');
  if (fs.existsSync(notFound)) return res.status(404).sendFile(notFound);
  return next();
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[server] Tyler Perry Hope & Foundation running`);
  console.log(`[server] Port:      ${PORT}`);
  console.log(`[server] DB file:   ${DB_PATH}`);
  console.log(`[server] Uploads:   ${UPLOAD_DIR}`);
  console.log(`[server] Public:    ${PUBLIC_DIR}`);
  console.log(`[server] PUBLIC_URL: ${process.env.PUBLIC_URL || '(derived from request)'}`);
});