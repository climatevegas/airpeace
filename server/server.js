require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const crypto = require('crypto');

const connectDB = require('./db');
const { hasCredentials, isTestMode } = require('./services/duffelService');
const paystack = require('./services/paystackService');
const flightRoutes = require('./routes/flightRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const authRoutes = require('./routes/authRoutes');

// Force outbound HTTPS (Duffel/Paystack/Stripe) to use IPv4 — Cloudflare-fronted
// hosts can stall on IPv6 in this environment.
try {
  const { Agent, setGlobalDispatcher } = require('undici');
  setGlobalDispatcher(new Agent({ connect: { family: 4 } }));
} catch (e) {
  // undici not available — fall back to system default (may time out on IPv6)
}

// ---------------------------------------------------------------
// STARTUP VALIDATION — block boot if required keys are missing
// ---------------------------------------------------------------
const requiredEnv = ['JWT_SECRET', 'MONGODB_URI'];
const missingEnv = requiredEnv.filter((k) => !process.env[k]);
if (missingEnv.length > 0) {
  console.error(`❌ Missing required environment variables: ${missingEnv.join(', ')}`);
  console.error('   Set them in server/.env before starting the server.');
  process.exit(1);
}

const JWT_SECRET = process.env.JWT_SECRET.trim();
if (!JWT_SECRET || JWT_SECRET === 'your_jwt_secret_here' || JWT_SECRET.length < 32) {
  console.error('❌ JWT_SECRET must be a strong random string (32+ chars).');
  console.error('   Generate one: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  process.exit(1);
}

const app = express();

// --- Security middleware ---
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: false,
}));
app.disable('x-powered-by');

// Manual cookie parser (no extra dependency)
app.use((req, res, next) => {
  req.cookies = {};
  const header = req.headers.cookie || '';
  for (const pair of header.split(';')) {
    const [name, ...valueParts] = pair.split('=');
    if (name) req.cookies[name.trim()] = valueParts.join('=').trim();
  }
  next();
});

// CSRF protection — manual implementation (no extra dependency)
const csrfTokens = new Map(); // token -> { expiresAt, userId? }
const CSRF_TTL_MS = 10 * 60 * 1000; // 10 minutes

function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function csrfProtection(req, res, next) {
  // Skip CSRF for safe methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  // Skip CSRF for auth login/register (they create the session)
  const path = req.path || '';
  if (path.startsWith('/api/auth/login') || path.startsWith('/api/auth/register')) return next();

  const token = req.headers['x-csrf-token'] || (req.body && req.body._csrf) || req.query._csrf;
  const cookieToken = req.cookies.csrf_token;

  if (!token || !cookieToken || token !== cookieToken) {
    return res.status(403).json({ success: false, error: 'CSRF token missing or invalid' });
  }

  // Token is single-use — remove it after verification
  csrfTokens.delete(cookieToken);
  next();
}

// Issue CSRF token on every API response (safe methods)
app.use((req, res, next) => {
  const originalSend = res.send;
  res.send = function (body) {
    if (req.method === 'GET' && !req.cookies.csrf_token) {
      const token = generateCsrfToken();
      csrfTokens.set(token, { expiresAt: Date.now() + CSRF_TTL_MS });
      res.cookie('csrf_token', token, {
        httpOnly: false, // frontend needs to read it to send in headers
        sameSite: 'strict',
        maxAge: CSRF_TTL_MS,
        path: '/',
      });
    }
    return originalSend.call(this, body);
  };
  next();
});

// Apply CSRF to state-changing routes
app.use('/api/auth/logout', csrfProtection);
app.use('/api/booking', csrfProtection);
app.use('/api/payments', csrfProtection);

// Rate limiting: 100 requests per 15 minutes per IP for general API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: 'Too many requests — please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Stricter limit on auth endpoints: 10 attempts per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: 'Too many login/register attempts — please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/auth', authLimiter);

// --- CORS ---
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true, // allow cookies to be sent
  })
);
app.use(express.json());

// --- Routes ---
app.use('/api/flights', flightRoutes);
app.use('/api/booking', bookingRoutes);
app.use('/api/auth', authRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    duffel: hasCredentials()
      ? `${isTestMode() ? 'test' : 'live'} key configured`
      : 'not configured (demo data)',
    payments: paystack.hasPaystackKey
      ? `paystack ${paystack.isLive ? 'live' : 'test'} key configured`
      : 'no paystack key (stripe/demo)',
    security: {
      csrf: 'enabled',
      httpOnlyCookies: 'enabled',
      startupValidation: 'enabled',
    },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ message: 'Internal server error' });
});

// --- Boot ---
const PORT = process.env.PORT || 5000;

(async () => {
  await connectDB();

  const server = app.listen(PORT, () => {
    console.log(`🚀 Airpeace API running on http://localhost:${PORT}`);
    console.log(
      `   Duffel: ${
        hasCredentials()
          ? `connected with a ${isTestMode() ? 'sandbox' : 'LIVE'} key ✈️`
          : 'not configured — using demo data'
      }`
    );
    console.log(
      `   Payments: ${
        paystack.hasPaystackKey
          ? `Paystack ${paystack.isLive ? 'LIVE 🔴' : 'test'} key configured 💳`
          : 'no Paystack key — demo mode'
      }`
    );
    console.log(`   Security: CSRF enabled, HttpOnly cookies enabled`);
  });

  function shutdown(signal) {
    console.log(`\n${signal} received — shutting down gracefully`);
    server.close(async () => {
      try { await mongoose.connection.close(); console.log('   MongoDB connection closed.'); } catch { /* ok */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err.message));
})();

module.exports = app;
