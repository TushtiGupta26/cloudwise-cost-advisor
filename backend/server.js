import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { initDatabase, pingDatabase, isMockDb } from './db/pool.js';
import authRoutes from './routes/auth.js';
import estimateRoutes from './routes/estimate.js';
import scenarioRoutes from './routes/scenarios.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

// Render / reverse proxies pass X-Forwarded-For for rate limiting.
app.set('trust proxy', 1);

// Basic security headers.
app.use(helmet());

// Configure CORS for deployed Vercel/Netlify frontend(s) + local dev.
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser tools (curl, Postman, evaluator health checks) with no Origin header.
      if (!origin) return callback(null, true);
      const cleaned = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes('*') || allowedOrigins.includes(cleaned)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '100kb' }));

// Gentle rate limit to keep free-tier Render & DB safe during traffic bursts.
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a minute and try again.' },
});

app.use('/api', apiLimiter);

/**
 * Mandatory GET /health endpoint.
 * Satisfies BOTH the hackathon PDF evaluator format (`roll_no`, `problem`, `commit`)
 * AND the standard service health fields (`status`, `timestamp`, `service`).
 */
app.get('/health', async (_req, res) => {
  let dbStatus = 'unknown';
  try {
    const ping = await pingDatabase();
    dbStatus = ping.mode;
  } catch {
    dbStatus = 'unreachable';
  }

  const commit =
    process.env.RENDER_GIT_COMMIT?.slice(0, 7) ||
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
    process.env.GIT_COMMIT?.slice(0, 7) ||
    'local-dev';

  return res.status(200).json({
    status: 'ok',
    service: 'cloudwise-api',
    timestamp: new Date().toISOString(),
    roll_no: process.env.ROLL_NO || '2300320100052',
    problem: 2,
    commit,
    database: dbStatus,
    mockMode: isMockDb(),
  });
});

app.get('/', (_req, res) => {
  res.json({
    service: 'CloudWise API (Problem 2 — ABES Cloud Hackathon 2026)',
    health: '/health',
    estimate: 'POST /api/estimate',
    config: 'GET /api/config',
    scenarios: '/api/scenarios',
  });
});

// Mount API routes.
app.use('/api/auth', authRoutes);
app.use('/api', estimateRoutes);
app.use('/api/scenarios', scenarioRoutes);

// 404 handler.
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized error handler.
app.use((err, _req, res, _next) => {
  console.error('[CloudWise API Error]', err.message);
  if (err.message?.includes('CORS policy')) {
    return res.status(403).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body.' });
  }
  return res.status(500).json({ error: 'Internal server error. Please try again.' });
});

async function start() {
  await initDatabase();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ CloudWise API listening on port ${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/health`);
    console.log(`   CORS origins: ${allowedOrigins.join(', ')}`);
  });
}

start().catch((err) => {
  console.error('❌ Failed to start CloudWise API:', err.message);
  process.exit(1);
});
