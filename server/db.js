import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { CONFIG, DB_PATH } from './config.js';

export const db = new DatabaseSync(DB_PATH);

// Enable WAL mode for concurrent reads and crash resilience
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      must_change_password INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS landing_pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      is_default INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      brand_name TEXT NOT NULL,
      handle_text TEXT NOT NULL,
      badge_text TEXT NOT NULL,
      headline TEXT NOT NULL,
      subheadline TEXT NOT NULL,
      member_count_text TEXT NOT NULL,
      deals_today_text TEXT NOT NULL,
      cta_text TEXT NOT NULL,
      footer_note TEXT NOT NULL,
      accent_color TEXT NOT NULL DEFAULT '#229ED9',
      theme_style TEXT NOT NULL DEFAULT 'pearl-frost',
      avatar_url TEXT DEFAULT '',
      hero_image_url TEXT DEFAULT '',
      hero_ratio TEXT NOT NULL DEFAULT 'auto',
      highlights_json TEXT NOT NULL,
      telegram_link TEXT NOT NULL,
      telegram_chat_id TEXT DEFAULT '',
      use_bot_invites INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS visitor_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_slug TEXT NOT NULL,
      session_id TEXT NOT NULL,
      event_id TEXT,
      ip_hash TEXT NOT NULL,
      country TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      device_type TEXT DEFAULT 'mobile',
      utm_source TEXT DEFAULT '',
      utm_medium TEXT DEFAULT '',
      utm_campaign TEXT DEFAULT '',
      fbclid TEXT DEFAULT '',
      fbp TEXT DEFAULT '',
      fbc TEXT DEFAULT '',
      bot_score INTEGER DEFAULT 0,
      status TEXT NOT NULL,
      block_reason TEXT DEFAULT '',
      dwell_ms INTEGER DEFAULT 0,
      invite_link TEXT DEFAULT '',
      telegram_user_id TEXT DEFAULT '',
      capi_sent INTEGER DEFAULT 0,
      capi_status TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      joined_at TEXT DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_logs_created_at ON visitor_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_logs_status ON visitor_logs(status);
    CREATE INDEX IF NOT EXISTS idx_logs_invite_link ON visitor_logs(invite_link);
    CREATE INDEX IF NOT EXISTS idx_logs_ip_hash ON visitor_logs(ip_hash);
    CREATE INDEX IF NOT EXISTS idx_logs_session ON visitor_logs(session_id);

    CREATE TABLE IF NOT EXISTS blocked_ips (
      ip_hash TEXT PRIMARY KEY,
      reason TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Safe column migration for existing SQLite databases
  const cols = db.prepare('PRAGMA table_info(landing_pages)').all().map((c) => c.name);
  if (!cols.includes('hero_ratio')) {
    db.exec("ALTER TABLE landing_pages ADD COLUMN hero_ratio TEXT NOT NULL DEFAULT 'auto'");
  }

  // Seed default admin user if none exists
  const adminCount = db.prepare('SELECT COUNT(*) AS cnt FROM admin_users').get().cnt;
  if (adminCount === 0) {
    db.prepare(
      'INSERT INTO admin_users (username, password_hash, must_change_password) VALUES (?, ?, 1)'
    ).run(CONFIG.defaultAdminUser, hashPassword(CONFIG.defaultAdminPass));
  }

  // Seed default security & tracking settings
  const defaultSettings = {
    meta_pixel_id: '',
    meta_capi_token: '',
    meta_test_event_code: '',
    meta_event_name: 'Subscribe',
    fire_pixel_on_pageview: '1',
    fire_conversion_mode: 'verified_click', // 'verified_click' | 'telegram_join_only'
    telegram_bot_token: '',
    telegram_webhook_secret: crypto.randomBytes(16).toString('hex'),
    shield_mode: 'silent', // 'silent' (tap-to-join) | 'turnstile'
    min_dwell_ms: '800',
    block_bots_strict: '1',
    block_desktop_traffic: '0',
    rate_limit_max_clicks: '4',
    rate_limit_window_min: '15',
    turnstile_site_key: '',
    turnstile_secret_key: '',
    redirect_delay_ms: '350',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  // Migrate legacy 'slide' mode to tap-to-join ('silent')
  db.prepare("UPDATE settings SET value = 'silent' WHERE key = 'shield_mode' AND value = 'slide'").run();

  // Seed default Deals / Offers / Shopping landing page
  const pageCount = db.prepare('SELECT COUNT(*) AS cnt FROM landing_pages').get().cnt;
  if (pageCount === 0) {
    const defaultHighlights = JSON.stringify([]);

    db.prepare(`
      INSERT INTO landing_pages (
        slug, is_default, is_active, brand_name, handle_text, badge_text,
        headline, subheadline, member_count_text, deals_today_text, cta_text,
        footer_note, accent_color, theme_style, avatar_url, hero_image_url,
        highlights_json, telegram_link, telegram_chat_id, use_bot_invites
      ) VALUES (?, 1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, '', 0)
    `).run(
      'deals-vip',
      'LootCart VIP Deals',
      '@lootcart_deals',
      'VERIFIED TELEGRAM CHANNEL',
      'Join Our Official Telegram Community',
      'Instant deals & exclusive offers in one place.',
      '48,400+ subscribers',
      'Free',
      'JOIN CHANNEL',
      'Protected Link • Opens in Telegram',
      '#229ED9',
      'pearl-frost',
      defaultHighlights,
      'https://t.me/telegram'
    );
  }
}

export function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const row of rows) out[row.key] = row.value;
  return out;
}

export function setSettings(entries) {
  const stmt = db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  for (const [k, v] of Object.entries(entries)) {
    stmt.run(k, String(v ?? ''));
  }
}

export function getLandingPageBySlug(slug) {
  if (!slug) {
    return (
      db.prepare('SELECT * FROM landing_pages WHERE is_default = 1 AND is_active = 1 LIMIT 1').get() ||
      db.prepare('SELECT * FROM landing_pages WHERE is_active = 1 ORDER BY id ASC LIMIT 1').get()
    );
  }
  return db
    .prepare('SELECT * FROM landing_pages WHERE slug = ? AND is_active = 1 LIMIT 1')
    .get(slug);
}
