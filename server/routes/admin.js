import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { CONFIG, UPLOAD_DIR } from '../config.js';
import { db, getAllSettings, hashPassword, setSettings, verifyPassword } from '../db.js';
import {
  checkRateLimit,
  createAdminSessionCookie,
  getClientIp,
  hashValue,
  requireAdmin,
  validateImageMagicBytes,
} from '../security.js';
import { sendMetaCapiEvent } from '../metaCapi.js';
import { registerTelegramWebhook, testBotAndChat } from '../telegramBot.js';

export const adminRouter = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

adminRouter.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = db
    .prepare('SELECT * FROM admin_users WHERE username = ? LIMIT 1')
    .get(String(username).trim());

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const cookieVal = createAdminSessionCookie(user);
  res.cookie('tg_admin_session', cookieVal, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    maxAge: 24 * 60 * 60 * 1000,
  });

  return res.json({
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      mustChangePassword: Boolean(user.must_change_password),
    },
  });
});

adminRouter.post('/logout', (_req, res) => {
  res.clearCookie('tg_admin_session');
  return res.json({ ok: true });
});

adminRouter.get('/me', requireAdmin, (req, res) => {
  const user = db
    .prepare('SELECT id, username, must_change_password FROM admin_users WHERE id = ?')
    .get(req.admin.uid);
  if (!user) return res.status(401).json({ error: 'Session invalid' });
  return res.json({
    user: {
      id: user.id,
      username: user.username,
      mustChangePassword: Boolean(user.must_change_password),
    },
  });
});

adminRouter.post('/change-password', requireAdmin, (req, res) => {
  const { currentPassword, newPassword, newUsername } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    return res.status(400).json({
      error: 'Current password and a new password (min 8 characters) are required.',
    });
  }

  const user = db.prepare('SELECT * FROM admin_users WHERE id = ?').get(req.admin.uid);
  if (!user || !verifyPassword(String(currentPassword), user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  const nextUsername = newUsername && String(newUsername).trim() ? String(newUsername).trim() : user.username;
  db.prepare(`
    UPDATE admin_users
    SET username = ?, password_hash = ?, must_change_password = 0, updated_at = datetime('now')
    WHERE id = ?
  `).run(nextUsername, hashPassword(String(newPassword)), user.id);

  const refreshed = db.prepare('SELECT id, username FROM admin_users WHERE id = ?').get(user.id);
  res.cookie('tg_admin_session', createAdminSessionCookie(refreshed), {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    maxAge: 24 * 60 * 60 * 1000,
  });

  return res.json({ ok: true, username: refreshed.username });
});

// Dashboard Analytics & Conversion Funnel
adminRouter.get('/analytics', requireAdmin, (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days || 7)));

  const summaryRows = db
    .prepare(`
      SELECT status, COUNT(*) AS cnt
      FROM visitor_logs
      WHERE created_at >= datetime('now', '-' || ? || ' days')
      GROUP BY status
    `)
    .all(String(days));

  const counts = {};
  for (const r of summaryRows) counts[r.status] = r.cnt;

  const pageViews = counts.PAGE_VIEW || 0;
  const verifiedClicks = (counts.VERIFIED_CLICK || 0) + (counts.JOINED_TELEGRAM || 0);
  const joinedTelegram = counts.JOINED_TELEGRAM || 0;
  const previewCrawlers = counts.PREVIEW_CRAWLER || 0;
  const blockedTotal = Object.entries(counts)
    .filter(([k]) => k.startsWith('BLOCKED_'))
    .reduce((acc, [, v]) => acc + v, 0);

  const blockBreakdown = Object.entries(counts)
    .filter(([k]) => k.startsWith('BLOCKED_'))
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count);

  const dailySeries = db
    .prepare(`
      SELECT
        substr(created_at, 1, 10) AS day,
        SUM(CASE WHEN status = 'PAGE_VIEW' THEN 1 ELSE 0 END) AS views,
        SUM(CASE WHEN status IN ('VERIFIED_CLICK', 'JOINED_TELEGRAM') THEN 1 ELSE 0 END) AS verified,
        SUM(CASE WHEN status = 'JOINED_TELEGRAM' THEN 1 ELSE 0 END) AS joined,
        SUM(CASE WHEN status LIKE 'BLOCKED_%' THEN 1 ELSE 0 END) AS blocked
      FROM visitor_logs
      WHERE created_at >= datetime('now', '-' || ? || ' days')
      GROUP BY substr(created_at, 1, 10)
      ORDER BY day ASC
    `)
    .all(String(days));

  const devices = db
    .prepare(`
      SELECT device_type, COUNT(*) AS cnt
      FROM visitor_logs
      WHERE status = 'PAGE_VIEW' AND created_at >= datetime('now', '-' || ? || ' days')
      GROUP BY device_type
    `)
    .all(String(days));

  const campaigns = db
    .prepare(`
      SELECT
        COALESCE(NULLIF(utm_campaign, ''), '(direct)') AS campaign,
        SUM(CASE WHEN status = 'PAGE_VIEW' THEN 1 ELSE 0 END) AS views,
        SUM(CASE WHEN status IN ('VERIFIED_CLICK', 'JOINED_TELEGRAM') THEN 1 ELSE 0 END) AS verified,
        SUM(CASE WHEN status = 'JOINED_TELEGRAM' THEN 1 ELSE 0 END) AS joined,
        SUM(CASE WHEN status LIKE 'BLOCKED_%' THEN 1 ELSE 0 END) AS blocked
      FROM visitor_logs
      WHERE created_at >= datetime('now', '-' || ? || ' days')
      GROUP BY campaign
      ORDER BY views DESC
      LIMIT 10
    `)
    .all(String(days));

  const recentLogs = db
    .prepare(`
      SELECT id, page_slug, event_id, ip_hash, device_type, utm_source, utm_campaign,
             fbclid, bot_score, status, block_reason, dwell_ms, capi_sent, capi_status, created_at, joined_at
      FROM visitor_logs
      ORDER BY id DESC
      LIMIT 100
    `)
    .all();

  const bannedCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM blocked_ips WHERE expires_at > datetime('now')")
    .get().cnt;

  return res.json({
    days,
    funnel: {
      pageViews,
      verifiedClicks,
      joinedTelegram,
      blockedTotal,
      previewCrawlers,
      bannedIps: bannedCount,
      verifyRate: pageViews > 0 ? Number(((verifiedClicks / pageViews) * 100).toFixed(1)) : 0,
      fakeBlockedRate:
        pageViews + blockedTotal > 0
          ? Number(((blockedTotal / (pageViews + blockedTotal)) * 100).toFixed(1))
          : 0,
    },
    blockBreakdown,
    dailySeries,
    devices,
    campaigns,
    recentLogs,
  });
});

adminRouter.get('/logs/export', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT id, created_at, page_slug, status, block_reason, bot_score, dwell_ms,
             device_type, utm_source, utm_campaign, fbclid, capi_sent, capi_status, joined_at
      FROM visitor_logs
      ORDER BY id DESC
      LIMIT 5000
    `)
    .all();

  const header = [
    'id',
    'created_at',
    'page_slug',
    'status',
    'block_reason',
    'bot_score',
    'dwell_ms',
    'device_type',
    'utm_source',
    'utm_campaign',
    'fbclid',
    'capi_sent',
    'capi_status',
    'joined_at',
  ];

  const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(header.map((k) => csvCell(r[k])).join(','));
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="traffic-logs.csv"');
  return res.send(lines.join('\n'));
});

adminRouter.post('/clear-bans', requireAdmin, (_req, res) => {
  db.prepare('DELETE FROM blocked_ips').run();
  return res.json({ ok: true });
});

adminRouter.post('/clear-logs', requireAdmin, (_req, res) => {
  db.prepare('DELETE FROM visitor_logs').run();
  db.prepare('DELETE FROM blocked_ips').run();
  return res.json({ ok: true });
});

// Settings CRUD
adminRouter.get('/settings', requireAdmin, (_req, res) => {
  return res.json({ settings: getAllSettings() });
});

adminRouter.put('/settings', requireAdmin, (req, res) => {
  const allowedKeys = [
    'meta_pixel_id',
    'meta_capi_token',
    'meta_test_event_code',
    'meta_event_name',
    'fire_pixel_on_pageview',
    'fire_conversion_mode',
    'telegram_bot_token',
    'shield_mode',
    'min_dwell_ms',
    'block_bots_strict',
    'block_desktop_traffic',
    'rate_limit_max_clicks',
    'rate_limit_window_min',
    'turnstile_site_key',
    'turnstile_secret_key',
    'redirect_delay_ms',
  ];
  const updates = {};
  for (const k of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, k)) {
      updates[k] = String(req.body[k] ?? '').trim();
    }
  }
  setSettings(updates);
  return res.json({ ok: true, settings: getAllSettings() });
});

const ALLOWED_HERO_RATIOS = new Set(['auto', '16:9', '4:3', '1:1', '4:5', '9:16']);
function normalizeRatio(r) {
  return ALLOWED_HERO_RATIOS.has(String(r || '')) ? String(r) : 'auto';
}

// Landing Pages CRUD
adminRouter.get('/pages', requireAdmin, (_req, res) => {
  const pages = db.prepare('SELECT * FROM landing_pages ORDER BY is_default DESC, id ASC').all();
  return res.json({ pages });
});

adminRouter.post('/pages', requireAdmin, (req, res) => {
  const b = req.body || {};
  const slug = String(b.slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  if (!slug) return res.status(400).json({ error: 'Valid URL slug is required.' });
  if (!b.telegram_link || !String(b.telegram_link).startsWith('http')) {
    return res.status(400).json({ error: 'Valid Telegram link (https://t.me/...) is required.' });
  }

  const highlightsJson =
    typeof b.highlights_json === 'string'
      ? b.highlights_json
      : JSON.stringify(Array.isArray(b.highlights) ? b.highlights : []);

  if (b.is_default) {
    db.prepare('UPDATE landing_pages SET is_default = 0').run();
  }

  try {
    const info = db
      .prepare(`
        INSERT INTO landing_pages (
          slug, is_default, is_active, brand_name, handle_text, badge_text,
          headline, subheadline, member_count_text, deals_today_text, cta_text,
          footer_note, accent_color, theme_style, avatar_url, hero_image_url, hero_ratio,
          highlights_json, telegram_link, telegram_chat_id, use_bot_invites
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        slug,
        b.is_default ? 1 : 0,
        b.is_active === false || b.is_active === 0 ? 0 : 1,
        String(b.brand_name || 'VIP Deals Channel').slice(0, 100),
        String(b.handle_text || '@vip_deals').slice(0, 80),
        String(b.badge_text || 'VERIFIED DEALS CHANNEL').slice(0, 60),
        String(b.headline || 'Join Our Exclusive Telegram Channel').slice(0, 220),
        String(b.subheadline || '').slice(0, 500),
        String(b.member_count_text || '25,000+ Members').slice(0, 80),
        String(b.deals_today_text || '100+ Deals Today').slice(0, 80),
        String(b.cta_text || 'JOIN TELEGRAM CHANNEL FREE').slice(0, 80),
        String(b.footer_note || '100% Free • Instant Access').slice(0, 140),
        String(b.accent_color || '#229ED9').slice(0, 20),
        String(b.theme_style || 'pearl-frost').slice(0, 40),
        String(b.avatar_url || '').slice(0, 300),
        String(b.hero_image_url || '').slice(0, 300),
        normalizeRatio(b.hero_ratio),
        highlightsJson,
        String(b.telegram_link).trim().slice(0, 300),
        String(b.telegram_chat_id || '').trim().slice(0, 100),
        b.use_bot_invites ? 1 : 0
      );
    const created = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(info.lastInsertRowid);
    return res.json({ ok: true, page: created });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

adminRouter.put('/pages/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Page not found.' });

  const b = req.body || {};
  const slug = String(b.slug || existing.slug)
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  if (b.is_default) {
    db.prepare('UPDATE landing_pages SET is_default = 0').run();
  }

  const highlightsJson =
    typeof b.highlights_json === 'string'
      ? b.highlights_json
      : Array.isArray(b.highlights)
        ? JSON.stringify(b.highlights)
        : existing.highlights_json;

  db.prepare(`
    UPDATE landing_pages SET
      slug = ?, is_default = ?, is_active = ?, brand_name = ?, handle_text = ?,
      badge_text = ?, headline = ?, subheadline = ?, member_count_text = ?,
      deals_today_text = ?, cta_text = ?, footer_note = ?, accent_color = ?,
      theme_style = ?, avatar_url = ?, hero_image_url = ?, hero_ratio = ?, highlights_json = ?,
      telegram_link = ?, telegram_chat_id = ?, use_bot_invites = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    slug,
    b.is_default !== undefined ? (b.is_default ? 1 : 0) : existing.is_default,
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
    String(b.brand_name ?? existing.brand_name).slice(0, 100),
    String(b.handle_text ?? existing.handle_text).slice(0, 80),
    String(b.badge_text ?? existing.badge_text).slice(0, 60),
    String(b.headline ?? existing.headline).slice(0, 220),
    String(b.subheadline ?? existing.subheadline).slice(0, 500),
    String(b.member_count_text ?? existing.member_count_text).slice(0, 80),
    String(b.deals_today_text ?? existing.deals_today_text).slice(0, 80),
    String(b.cta_text ?? existing.cta_text).slice(0, 80),
    String(b.footer_note ?? existing.footer_note).slice(0, 140),
    String(b.accent_color ?? existing.accent_color).slice(0, 20),
    String(b.theme_style ?? existing.theme_style).slice(0, 40),
    String(b.avatar_url ?? existing.avatar_url).slice(0, 300),
    String(b.hero_image_url ?? existing.hero_image_url).slice(0, 300),
    b.hero_ratio !== undefined ? normalizeRatio(b.hero_ratio) : (existing.hero_ratio || 'auto'),
    highlightsJson,
    String(b.telegram_link ?? existing.telegram_link).trim().slice(0, 300),
    String(b.telegram_chat_id ?? existing.telegram_chat_id).trim().slice(0, 100),
    b.use_bot_invites !== undefined ? (b.use_bot_invites ? 1 : 0) : existing.use_bot_invites,
    id
  );

  const updated = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(id);
  return res.json({ ok: true, page: updated });
});

adminRouter.delete('/pages/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM landing_pages').get().cnt;
  if (count <= 1) {
    return res.status(400).json({ error: 'Cannot delete the last remaining landing page.' });
  }
  db.prepare('DELETE FROM landing_pages WHERE id = ?').run(id);
  return res.json({ ok: true });
});

// Safe image upload (validates real PNG/JPEG/WEBP/GIF magic bytes)
adminRouter.post('/upload', requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image file provided.' });
  }
  const ext = validateImageMagicBytes(req.file.buffer);
  if (!ext) {
    return res.status(400).json({
      error: 'Invalid image file. Only PNG, JPG, WEBP, and GIF images are allowed.',
    });
  }
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), req.file.buffer);
  return res.json({ ok: true, url: `/uploads/${filename}` });
});

// Test Meta CAPI connection
adminRouter.post('/test-meta-capi', requireAdmin, async (req, res) => {
  const settings = getAllSettings();
  const result = await sendMetaCapiEvent({
    pixelId: settings.meta_pixel_id,
    accessToken: settings.meta_capi_token,
    testEventCode: settings.meta_test_event_code,
    eventName: settings.meta_event_name || 'Subscribe',
    eventId: `test_${Date.now()}`,
    eventSourceUrl: `${req.protocol}://${req.get('host')}/`,
    clientIp: getClientIp(req),
    clientUserAgent: req.headers['user-agent'],
    customData: { test_mode: true },
  });
  return res.json(result);
});

// Test Telegram Bot & Set Webhook
adminRouter.post('/test-telegram-bot', requireAdmin, async (req, res) => {
  const settings = getAllSettings();
  const { chatId } = req.body || {};
  const token = settings.telegram_bot_token;
  if (!token) {
    return res.status(400).json({ error: 'Please save your Telegram Bot Token first.' });
  }
  try {
    const info = await testBotAndChat(token, chatId);
    return res.json({ ok: true, ...info });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

adminRouter.post('/register-telegram-webhook', requireAdmin, async (req, res) => {
  const settings = getAllSettings();
  const token = settings.telegram_bot_token;
  if (!token) {
    return res.status(400).json({ error: 'Please save your Telegram Bot Token first.' });
  }
  const baseUrl =
    CONFIG.publicBaseUrl ||
    `${req.headers['x-forwarded-proto'] || req.protocol}://${req.get('host')}`;
  if (!baseUrl.startsWith('https://')) {
    return res.status(400).json({
      error: `Telegram requires an HTTPS URL for webhooks (current: ${baseUrl}). Deploy to Render/Railway/VPS with HTTPS or set PUBLIC_BASE_URL.`,
    });
  }
  try {
    const webhookUrl = `${baseUrl}/api/telegram/webhook`;
    await registerTelegramWebhook({
      botToken: token,
      webhookUrl,
      secretToken: settings.telegram_webhook_secret,
    });
    return res.json({ ok: true, webhookUrl });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});
