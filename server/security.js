import crypto from 'node:crypto';
import { CONFIG } from './config.js';
import { db } from './db.js';

// In-memory sliding-window rate limiter and used challenge nonces
const rateBuckets = new Map();
const usedNonces = new Map();

// Cleanup stale entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [k, exp] of usedNonces.entries()) {
    if (exp < now) usedNonces.delete(k);
  }
  for (const [k, bucket] of rateBuckets.entries()) {
    if (bucket.resetAt < now) rateBuckets.delete(k);
  }
}, 5 * 60 * 1000).unref();

export function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '0.0.0.0';
}

export function hashValue(val) {
  return crypto
    .createHmac('sha256', CONFIG.sessionSecret)
    .update(String(val || ''))
    .digest('hex')
    .slice(0, 24);
}

export function sha256Lower(val) {
  if (!val) return undefined;
  return crypto
    .createHash('sha256')
    .update(String(val).trim().toLowerCase())
    .digest('hex');
}

export function detectDeviceType(ua) {
  const s = String(ua || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/i.test(s)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(s)) return 'mobile';
  return 'desktop';
}

const AD_PREVIEW_CRAWLERS = [
  'facebookexternalhit',
  'facebot',
  'meta-externalagent',
  'meta-externalfetcher',
  'telegrambot',
  'whatsapp',
  'twitterbot',
  'slackbot',
  'discordbot',
  'linkedinbot',
];

const MALICIOUS_OR_AUTOMATED_BOTS = [
  'headlesschrome',
  'phantomjs',
  'playwright',
  'puppeteer',
  'selenium',
  'webdriver',
  'curl/',
  'wget/',
  'python-requests',
  'python-urllib',
  'aiohttp',
  'httpx',
  'axios/',
  'node-fetch',
  'undici',
  'go-http-client',
  'scrapy',
  'postman',
  'insomnia',
  'ahrefsbot',
  'semrushbot',
  'mj12bot',
  'dotbot',
  'bytespider',
  'petalbot',
  'gptbot',
  'claudebot',
  'ccbot',
  'bingbot',
  'googlebot',
  'yandexbot',
  'baiduspider',
  'duckduckbot',
  'applebot',
  'dataprovider',
  'censys',
  'zgrab',
  'masscan',
  'nikto',
  'sqlmap',
];

export function classifyUserAgent(ua) {
  const raw = String(ua || '').trim();
  const lower = raw.toLowerCase();

  if (!raw || raw.length < 12) {
    return { kind: 'bot', reason: 'Empty or invalid User-Agent' };
  }
  for (const sig of AD_PREVIEW_CRAWLERS) {
    if (lower.includes(sig)) {
      return { kind: 'preview_crawler', reason: `Ad/Social Preview Crawler (${sig})` };
    }
  }
  for (const sig of MALICIOUS_OR_AUTOMATED_BOTS) {
    if (lower.includes(sig)) {
      return { kind: 'bot', reason: `Automated Bot/Scraper (${sig})` };
    }
  }
  return { kind: 'browser', reason: '' };
}

export function isIpBanned(ipHash) {
  const row = db
    .prepare("SELECT reason, expires_at FROM blocked_ips WHERE ip_hash = ? AND expires_at > datetime('now')")
    .get(ipHash);
  return row || null;
}

export function banIp(ipHash, reason, hours = 24) {
  db.prepare(`
    INSERT INTO blocked_ips (ip_hash, reason, expires_at)
    VALUES (?, ?, datetime('now', '+' || ? || ' hours'))
    ON CONFLICT(ip_hash) DO UPDATE SET reason = excluded.reason, expires_at = excluded.expires_at
  `).run(ipHash, reason, String(hours));
}

export function checkRateLimit(bucketKey, maxHits, windowMs) {
  const now = Date.now();
  const existing = rateBuckets.get(bucketKey);
  if (!existing || existing.resetAt < now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxHits - 1 };
  }
  existing.count += 1;
  if (existing.count > maxHits) {
    return { allowed: false, remaining: 0, retryAfterSec: Math.ceil((existing.resetAt - now) / 1000) };
  }
  return { allowed: true, remaining: maxHits - existing.count };
}

// HMAC-signed short-lived challenge token for anti-bot landing verification
export function createChallengeToken({ sessionId, ipHash, uaHash, slug }) {
  const payload = {
    n: crypto.randomBytes(12).toString('hex'),
    s: sessionId,
    i: ipHash,
    u: uaHash,
    p: slug,
    iat: Date.now(),
    exp: Date.now() + 30 * 60 * 1000, // 30 minutes
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', CONFIG.sessionSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyChallengeToken(token, { ipHash, uaHash, consume = true }) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, reason: 'Missing or malformed challenge token' };
  }
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', CONFIG.sessionSecret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Invalid token signature' };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, reason: 'Corrupt token payload' };
  }

  const now = Date.now();
  if (!payload.exp || now > payload.exp) {
    return { valid: false, reason: 'Challenge token expired' };
  }
  if (payload.i !== ipHash || payload.u !== uaHash) {
    return { valid: false, reason: 'Session/IP/UA mismatch (token replay attempt)' };
  }
  if (usedNonces.has(payload.n)) {
    return { valid: false, reason: 'Duplicate token replay blocked' };
  }
  if (consume) {
    usedNonces.set(payload.n, payload.exp);
  }
  return { valid: true, payload };
}

export async function verifyTurnstileToken(secretKey, token, ip) {
  if (!secretKey || !token) return { success: false, reason: 'Missing Turnstile token' };
  try {
    const body = new URLSearchParams({
      secret: secretKey,
      response: token,
      remoteip: ip || '',
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = await res.json();
    if (data.success) return { success: true };
    return { success: false, reason: `Turnstile failed: ${(data['error-codes'] || []).join(',')}` };
  } catch (err) {
    return { success: false, reason: `Turnstile verify error: ${err.message}` };
  }
}

// Admin session cookie helpers
export function createAdminSessionCookie(adminUser) {
  const payload = {
    uid: adminUser.id,
    usr: adminUser.username,
    iat: Date.now(),
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', CONFIG.sessionSecret)
    .update(`admin:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionCookie(cookieVal) {
  if (!cookieVal || typeof cookieVal !== 'string' || !cookieVal.includes('.')) return null;
  const [encoded, sig] = cookieVal.split('.');
  const expectedSig = crypto
    .createHmac('sha256', CONFIG.sessionSecret)
    .update(`admin:${encoded}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireAdmin(req, res, next) {
  const token = req.cookies?.tg_admin_session;
  const session = verifyAdminSessionCookie(token);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
  req.admin = session;
  next();
}

// Magic byte validation for safe image uploads (blocks SVG/HTML/JS disguised as images)
export function validateImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // GIF: 47 49 46 38
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'gif';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
