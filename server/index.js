import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { ADMIN_DIST_DIR, CONFIG, ROOT_DIR, UPLOAD_DIR } from './config.js';
import { initDatabase } from './db.js';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { renderBuiltinAdminHtml } from './adminHtml.js';

initDatabase();

const app = express();
if (CONFIG.trustProxy) {
  app.set('trust proxy', 1);
}

// Per-request CSP nonce for safe inline Meta Pixel & verification script
app.use((_req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://connect.facebook.net',
          'https://challenges.cloudflare.com',
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://www.facebook.com', 'https:'],
        connectSrc: ["'self'", 'https://www.facebook.com', 'https://connect.facebook.net'],
        frameSrc: ["'self'", 'https://challenges.cloudflare.com'],
        upgradeInsecureRequests: null,
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Health check for Render / Railway / Docker
app.get('/health', (_req, res) => {
  res.json({ ok: true, uptime: Math.round(process.uptime()) });
});

// Serve safely uploaded images
app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    maxAge: '7d',
    setHeaders(res) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

// Serve PWA App Icons
app.use('/icons', express.static(path.join(ROOT_DIR, 'public', 'icons'), { maxAge: '30d' }));

// PWA Manifest & Service Worker for Installable Admin App (/admin)
app.get('/admin/manifest.webmanifest', (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.json({
    id: '/admin',
    name: 'AdShield TG Admin Studio',
    short_name: 'AdShield',
    description: 'Manage Telegram Join Landing Pages, Photos, Anti-Fake-Click Shield & Meta CAPI.',
    start_url: '/admin',
    scope: '/admin',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#f3f7fc',
    theme_color: '#229ED9',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  });
});

app.get('/admin/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/admin');
  res.send(`
const CACHE_NAME = 'adshield-admin-v1';
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['/admin', '/icons/icon-192.png', '/icons/icon-512.png']).catch(() => {}))
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/') || event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
  `.trim());
});

// Admin API
app.use('/api/admin', adminRouter);

// Admin Panel SPA (uses built Vite React bundle if present, otherwise built-in Admin Studio)
if (fs.existsSync(path.join(ADMIN_DIST_DIR, 'index.html'))) {
  app.use('/admin', express.static(ADMIN_DIST_DIR));
  app.use('/admin', (_req, res) => {
    res.sendFile(path.join(ADMIN_DIST_DIR, 'index.html'));
  });
} else {
  app.use('/admin', (_req, res) => {
    res.status(200).send(renderBuiltinAdminHtml());
  });
}

// Public landing pages & anti-bot verification endpoints
app.use('/', publicRouter);

app.listen(CONFIG.port, () => {
  console.log(`========================================================`);
  console.log(` AdNex-Shield Telegram Landing Server running!`);
  console.log(` Public Landing : http://localhost:${CONFIG.port}/`);
  console.log(` Admin Panel    : http://localhost:${CONFIG.port}/admin`);
  console.log(` Default Login  : ${CONFIG.defaultAdminUser} / ${CONFIG.defaultAdminPass}`);
  console.log(`========================================================`);
});
