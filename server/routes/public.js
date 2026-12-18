import crypto from 'node:crypto';
import express from 'express';
import { db, getAllSettings, getLandingPageBySlug } from '../db.js';
import {
  banIp,
  checkRateLimit,
  classifyUserAgent,
  createChallengeToken,
  detectDeviceType,
  getClientIp,
  hashValue,
  isIpBanned,
  verifyAdminSessionCookie,
  verifyChallengeToken,
  verifyTurnstileToken,
} from '../security.js';
import { sendMetaCapiEvent } from '../metaCapi.js';
import { createSingleUseInviteLink } from '../telegramBot.js';
import { renderBlockedHtml, renderCrawlerHtml, renderLandingPage } from '../landingRenderer.js';

export const publicRouter = express.Router();

// Transient 30-min in-memory map of eventId -> raw clientIp for Telegram join CAPI attribution
// Keeps raw IPs out of persistent SQLite logs while preserving CAPI match quality.
const transientEventIps = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of transientEventIps.entries()) {
    if (v.exp < now) transientEventIps.delete(k);
  }
}, 5 * 60 * 1000).unref();

function parseUtm(query) {
  return {
    utm_source: String(query.utm_source || '').slice(0, 120),
    utm_medium: String(query.utm_medium || '').slice(0, 120),
    utm_campaign: String(query.utm_campaign || '').slice(0, 120),
    fbclid: String(query.fbclid || '').slice(0, 200),
  };
}

function handleLandingRequest(req, res) {
  if (req.method === 'HEAD') {
    return res.status(200).end();
  }

  const slug = req.params.slug || '';
  const page = getLandingPageBySlug(slug);
  if (!page) {
    return res.status(404).send(renderBlockedHtml('Page Not Found', 'This landing page is currently unavailable.'));
  }

  const settings = getAllSettings();
  const ua = req.headers['user-agent'] || '';
  const clientIp = getClientIp(req);
  const ipHash = hashValue(clientIp);
  const uaHash = hashValue(ua);
  const deviceType = detectDeviceType(ua);
  const utm = parseUtm(req.query);
  const isAdminPreview = Boolean(verifyAdminSessionCookie(req.cookies?.tg_admin_session));

  let sessionId = req.cookies?.tg_vis_sid;
  if (!sessionId || typeof sessionId !== 'string' || sessionId.length < 16) {
    sessionId = crypto.randomBytes(16).toString('hex');
    res.cookie('tg_vis_sid', sessionId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
      maxAge: 24 * 60 * 60 * 1000,
    });
  }

  const uaClass = classifyUserAgent(ua);

  // 1. Ad-network / Social Preview Crawlers: serve clean OpenGraph metadata ONLY (no Pixel, no Telegram link!)
  // Deduplicate per IP+UA+slug within 1 hour so repeated platform probes don't inflate metrics.
  if (uaClass.kind === 'preview_crawler') {
    const recentCrawler = db
      .prepare(
        "SELECT id FROM visitor_logs WHERE status = 'PREVIEW_CRAWLER' AND ip_hash = ? AND page_slug = ? AND created_at >= datetime('now', '-60 minutes') LIMIT 1"
      )
      .get(ipHash, page.slug);
    if (!recentCrawler) {
      db.prepare(`
        INSERT INTO visitor_logs (
          page_slug, session_id, ip_hash, user_agent, device_type,
          utm_source, utm_medium, utm_campaign, fbclid, bot_score, status, block_reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 80, 'PREVIEW_CRAWLER', ?)
      `).run(
        page.slug,
        sessionId,
        ipHash,
        ua.slice(0, 300),
        deviceType,
        utm.utm_source,
        utm.utm_medium,
        utm.utm_campaign,
        utm.fbclid,
        uaClass.reason
      );
    }
    return res.status(200).send(renderCrawlerHtml(page, req));
  }

  // 2. Banned IP check
  const banned = isIpBanned(ipHash);
  if (banned) {
    return res.status(403).send(renderBlockedHtml('Access Restricted', 'Automated or suspicious traffic detected.'));
  }

  // 3. Strict Bot UA blocking on GET (returns 403; passive internet port scanners are logged as SCANNER_BLOCKED, not click-fraud)
  if (uaClass.kind === 'bot' && settings.block_bots_strict === '1') {
    const recentScanner = db
      .prepare(
        "SELECT id FROM visitor_logs WHERE status = 'SCANNER_BLOCKED' AND ip_hash = ? AND created_at >= datetime('now', '-60 minutes') LIMIT 1"
      )
      .get(ipHash);
    if (!recentScanner) {
      db.prepare(`
        INSERT INTO visitor_logs (
          page_slug, session_id, ip_hash, user_agent, device_type,
          utm_source, utm_medium, utm_campaign, fbclid, bot_score, status, block_reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 95, 'SCANNER_BLOCKED', ?)
      `).run(
        page.slug,
        sessionId,
        ipHash,
        ua.slice(0, 300),
        deviceType,
        utm.utm_source,
        utm.utm_medium,
        utm.utm_campaign,
        utm.fbclid,
        uaClass.reason
      );
    }
    return res.status(403).send(renderBlockedHtml('Access Restricted', 'Automated requests are not permitted.'));
  }

  // 4. Legitimate browser: issue signed challenge token (actual PAGE_VIEW is recorded once per session via JS /api/view-beacon)
  const challengeToken = createChallengeToken({
    sessionId,
    ipHash,
    uaHash,
    slug: page.slug,
  });

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  return res.status(200).send(renderLandingPage({ page, settings, challengeToken, utm, req, isAdminPreview }));
}

publicRouter.get('/', handleLandingRequest);
publicRouter.get('/p/:slug', handleLandingRequest);

// Deduplicated JS Human Page-View Beacon (prevents F5 refresh spam, non-JS scanner noise, and admin self-views)
publicRouter.post('/api/view-beacon', (req, res) => {
  if (verifyAdminSessionCookie(req.cookies?.tg_admin_session)) {
    return res.json({ ok: true, ignored: 'admin_preview' });
  }

  const ua = req.headers['user-agent'] || '';
  const uaClass = classifyUserAgent(ua);
  if (uaClass.kind !== 'browser') {
    return res.json({ ok: true, ignored: 'non_browser' });
  }

  const clientIp = getClientIp(req);
  const ipHash = hashValue(clientIp);
  const uaHash = hashValue(ua);
  const { token, slug, webdriver, screen, utm = {}, fbp = '', fbc = '' } = req.body || {};

  if (webdriver === true || !screen || Number(screen.w) < 100 || Number(screen.h) < 100) {
    return res.json({ ok: true, ignored: 'headless' });
  }

  const tokenCheck = verifyChallengeToken(token, { ipHash, uaHash, consume: false });
  if (!tokenCheck.valid) {
    return res.status(403).json({ ok: false });
  }

  const page = getLandingPageBySlug(slug);
  if (!page) return res.status(404).json({ ok: false });

  const sessionId = tokenCheck.payload.s;

  // Deduplicate: at most 1 PAGE_VIEW per session OR per IP+slug within 30 minutes
  const existing = db
    .prepare(
      `SELECT id FROM visitor_logs
       WHERE status = 'PAGE_VIEW' AND page_slug = ?
         AND (session_id = ? OR ip_hash = ?)
         AND created_at >= datetime('now', '-30 minutes')
       LIMIT 1`
    )
    .get(page.slug, sessionId, ipHash);

  if (!existing) {
    db.prepare(`
      INSERT INTO visitor_logs (
        page_slug, session_id, ip_hash, user_agent, device_type,
        utm_source, utm_medium, utm_campaign, fbclid, fbp, fbc, bot_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PAGE_VIEW')
    `).run(
      page.slug,
      sessionId,
      ipHash,
      ua.slice(0, 300),
      detectDeviceType(ua),
      String(utm.utm_source || '').slice(0, 120),
      String(utm.utm_medium || '').slice(0, 120),
      String(utm.utm_campaign || '').slice(0, 120),
      String(utm.fbclid || '').slice(0, 200),
      String(fbp || '').slice(0, 120),
      String(fbc || '').slice(0, 200)
    );
  }

  return res.json({ ok: true, deduplicated: Boolean(existing) });
});

// Honeypot endpoint for bots that scrape hidden links
publicRouter.get('/api/trap-link', (req, res) => {
  const ua = req.headers['user-agent'] || '';
  const ipHash = hashValue(getClientIp(req));
  banIp(ipHash, 'Hidden honeypot link clicked by bot', 24);
  db.prepare(`
    INSERT INTO visitor_logs (page_slug, session_id, ip_hash, user_agent, bot_score, status, block_reason)
    VALUES ('trap', 'trap', ?, ?, 100, 'BLOCKED_HONEYPOT', 'Hidden honeypot link triggered')
  `).run(ipHash, ua.slice(0, 300));
  return res.status(403).send('Forbidden');
});

publicRouter.post('/api/verify-click', async (req, res) => {
  const settings = getAllSettings();
  const ua = req.headers['user-agent'] || '';
  const clientIp = getClientIp(req);
  const ipHash = hashValue(clientIp);
  const uaHash = hashValue(ua);
  const deviceType = detectDeviceType(ua);

  const {
    token,
    slug,
    honeypot,
    webdriver,
    screen,
    interactions,
    slid,
    turnstileToken,
    pow,
    utm = {},
    fbp = '',
    fbc = '',
  } = req.body || {};

  const page = getLandingPageBySlug(slug);
  if (!page) {
    return res.status(404).json({ error: 'Landing page not found.' });
  }

  const logBlock = (status, reason, botScore = 90, dwellMs = 0) => {
    db.prepare(`
      INSERT INTO visitor_logs (
        page_slug, session_id, ip_hash, user_agent, device_type,
        utm_source, utm_medium, utm_campaign, fbclid, fbp, fbc,
        bot_score, status, block_reason, dwell_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      page.slug,
      String(req.cookies?.tg_vis_sid || 'unknown').slice(0, 64),
      ipHash,
      ua.slice(0, 300),
      deviceType,
      String(utm.utm_source || '').slice(0, 120),
      String(utm.utm_medium || '').slice(0, 120),
      String(utm.utm_campaign || '').slice(0, 120),
      String(utm.fbclid || '').slice(0, 200),
      String(fbp || '').slice(0, 120),
      String(fbc || '').slice(0, 200),
      botScore,
      status,
      reason,
      dwellMs
    );
  };

  // 1. Banned IP / Bot UA checks
  const banned = isIpBanned(ipHash);
  if (banned) {
    logBlock('BLOCKED_IP', banned.reason, 100);
    return res.status(403).json({ error: 'Access denied due to suspicious activity.' });
  }

  const uaClass = classifyUserAgent(ua);
  if (uaClass.kind !== 'browser') {
    logBlock('BLOCKED_BOT', uaClass.reason || 'Non-browser UA', 98);
    return res.status(403).json({ error: 'Automated requests blocked.' });
  }

  // 2. Honeypot field check
  if (honeypot && String(honeypot).trim() !== '') {
    banIp(ipHash, 'Honeypot form field filled', 24);
    logBlock('BLOCKED_HONEYPOT', 'Bot filled invisible honeypot field', 100);
    return res.status(403).json({ error: 'Security check failed.' });
  }

  // 3. Rate limit check
  const maxClicks = Math.max(1, Number(settings.rate_limit_max_clicks || 4));
  const windowMin = Math.max(1, Number(settings.rate_limit_window_min || 15));
  const rl = checkRateLimit(`click:${ipHash}`, maxClicks, windowMin * 60 * 1000);
  if (!rl.allowed) {
    logBlock('BLOCKED_RATE_LIMIT', `Exceeded ${maxClicks} clicks in ${windowMin}m`, 85);
    return res.status(429).json({
      error: `Too many attempts. Please wait ${rl.retryAfterSec}s.`,
      code: 'RATE_LIMIT',
    });
  }

  // 4. Verify HMAC challenge token (do not consume until checks pass)
  const tokenCheck = verifyChallengeToken(token, { ipHash, uaHash, consume: false });
  if (!tokenCheck.valid) {
    logBlock('BLOCKED_TOKEN', tokenCheck.reason, 90);
    return res.status(403).json({ error: 'Session expired. Please reload the page.' });
  }

  const serverDwellMs = Date.now() - tokenCheck.payload.iat;

  // 5. Desktop blocking (optional setting for mobile-only Meta Ads)
  if (settings.block_desktop_traffic === '1' && deviceType === 'desktop') {
    logBlock('BLOCKED_DESKTOP', 'Desktop traffic blocked by campaign rule', 40, serverDwellMs);
    return res.status(403).json({
      error: 'Please open this offer link on your mobile phone with Telegram installed.',
      code: 'MOBILE_ONLY',
    });
  }

  // 6. Headless / automation signals
  if (webdriver === true) {
    banIp(ipHash, 'Headless webdriver detected', 12);
    logBlock('BLOCKED_HEADLESS', 'navigator.webdriver === true', 100, serverDwellMs);
    return res.status(403).json({ error: 'Automated browser blocked.' });
  }

  if (!screen || Number(screen.w) < 100 || Number(screen.h) < 100) {
    logBlock('BLOCKED_HEADLESS', 'Invalid screen dimensions', 95, serverDwellMs);
    return res.status(403).json({ error: 'Browser environment check failed.' });
  }

  // Verify lightweight client JS proof (ensures JS ran against exact token)
  const expectedPow = crypto
    .createHash('sha256')
    .update(`adx:${tokenCheck.payload.n}`)
    .digest('hex')
    .slice(0, 12);
  if (pow !== expectedPow) {
    logBlock('BLOCKED_BOT', 'Invalid JS proof-of-execution', 95, serverDwellMs);
    return res.status(403).json({ error: 'Security verification failed.' });
  }

  // 7. Server-side minimum dwell time check (prevents instant bot clicks & accidental bounce taps)
  const minDwellMs = Math.max(0, Number(settings.min_dwell_ms || 800));
  if (serverDwellMs < minDwellMs) {
    logBlock(
      'BLOCKED_FAST_CLICK',
      `Clicked in ${serverDwellMs}ms (min ${minDwellMs}ms)`,
      75,
      serverDwellMs
    );
    return res.status(400).json({
      error: 'Verifying offer availability... please tap again in a second.',
      code: 'TOO_FAST',
      retryAfterMs: minDwellMs - serverDwellMs + 150,
    });
  }

  // 8. Behavioral interaction check
  if (Number(interactions || 0) < 1) {
    logBlock('BLOCKED_NO_INTERACTION', 'Zero human pointer/touch/scroll events', 85, serverDwellMs);
    return res.status(400).json({
      error: 'Please interact with the page to verify you are human.',
      code: 'NO_INTERACTION',
    });
  }

  // 9. Turnstile check (when enabled)
  if (settings.shield_mode === 'turnstile' && settings.turnstile_secret_key) {
    const ts = await verifyTurnstileToken(settings.turnstile_secret_key, turnstileToken, clientIp);
    if (!ts.success) {
      logBlock('BLOCKED_TURNSTILE', ts.reason, 85, serverDwellMs);
      return res.status(403).json({
        error: 'Human verification failed. Please complete the check again.',
        code: 'TURNSTILE_FAILED',
      });
    }
  }

  // 10. All security checks passed! Consume token nonce so it cannot be replayed
  const consumeCheck = verifyChallengeToken(token, { ipHash, uaHash, consume: true });
  if (!consumeCheck.valid) {
    logBlock('BLOCKED_REPLAY', consumeCheck.reason, 90, serverDwellMs);
    return res.status(403).json({ error: 'Duplicate click blocked. Please reload.' });
  }

  const eventId = `evt_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  const sessionId = tokenCheck.payload.s;
  const useBotInvites =
    page.use_bot_invites === 1 &&
    Boolean(settings.telegram_bot_token?.trim()) &&
    Boolean(page.telegram_chat_id?.trim());

  let redirectUrl = page.telegram_link;
  let inviteLinkGenerated = '';

  if (useBotInvites) {
    try {
      inviteLinkGenerated = await createSingleUseInviteLink({
        botToken: settings.telegram_bot_token,
        chatId: page.telegram_chat_id,
        clickTag: eventId,
        expireSeconds: 900,
      });
      redirectUrl = inviteLinkGenerated;
    } catch (err) {
      console.error('[TelegramBot] Failed to create single-use invite link:', err.message);
      // Graceful fallback to static link if Telegram API errors so user isn't stuck
      redirectUrl = page.telegram_link;
    }
  }

  const shouldFireOnClick =
    settings.fire_conversion_mode !== 'telegram_join_only' || !useBotInvites || !inviteLinkGenerated;

  let capiSent = 0;
  let capiStatus = 'DEFERRED_UNTIL_TG_JOIN';

  const sourceUrl = `${req.protocol}://${req.get('host')}${page.is_default ? '/' : `/p/${page.slug}`}`;

  if (shouldFireOnClick) {
    const capiResult = await sendMetaCapiEvent({
      pixelId: settings.meta_pixel_id,
      accessToken: settings.meta_capi_token,
      testEventCode: settings.meta_test_event_code,
      eventName: settings.meta_event_name || 'Subscribe',
      eventId,
      eventSourceUrl: sourceUrl,
      clientIp,
      clientUserAgent: ua,
      fbp,
      fbc,
      fbclid: utm.fbclid,
      externalId: sessionId,
      customData: {
        page_slug: page.slug,
        utm_campaign: utm.utm_campaign || undefined,
      },
    });
    capiSent = capiResult.sent ? 1 : 0;
    capiStatus = capiResult.skipped ? 'SKIPPED_NOT_CONFIGURED' : capiResult.status || capiResult.reason;
  } else {
    // Store IP transiently in memory so when Telegram join webhook arrives we have exact CAPI IP
    transientEventIps.set(eventId, { ip: clientIp, exp: Date.now() + 30 * 60 * 1000 });
  }

  db.prepare(`
    INSERT INTO visitor_logs (
      page_slug, session_id, event_id, ip_hash, user_agent, device_type,
      utm_source, utm_medium, utm_campaign, fbclid, fbp, fbc,
      bot_score, status, block_reason, dwell_ms, invite_link, capi_sent, capi_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'VERIFIED_CLICK', '', ?, ?, ?, ?)
  `).run(
    page.slug,
    sessionId,
    eventId,
    ipHash,
    ua.slice(0, 300),
    deviceType,
    String(utm.utm_source || '').slice(0, 120),
    String(utm.utm_medium || '').slice(0, 120),
    String(utm.utm_campaign || '').slice(0, 120),
    String(utm.fbclid || '').slice(0, 200),
    String(fbp || '').slice(0, 120),
    String(fbc || '').slice(0, 200),
    serverDwellMs,
    inviteLinkGenerated,
    capiSent,
    capiStatus
  );

  return res.json({
    ok: true,
    redirectUrl,
    eventId,
    firePixelConversion: shouldFireOnClick && Boolean(settings.meta_pixel_id),
    metaEventName: settings.meta_event_name || 'Subscribe',
    delayMs: Number(settings.redirect_delay_ms || 350),
  });
});

// Telegram Bot Webhook for True Channel Join Tracking (AdNex Pages style!)
publicRouter.post('/api/telegram/webhook', async (req, res) => {
  const settings = getAllSettings();
  const secretHeader = String(req.headers['x-telegram-bot-api-secret-token'] || '');
  const expectedSecret = String(settings.telegram_webhook_secret || '');

  if (expectedSecret) {
    const a = Buffer.from(secretHeader);
    const b = Buffer.from(expectedSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).json({ error: 'Invalid webhook secret' });
    }
  }

  const update = req.body || {};
  const memberUpdate = update.chat_member || update.chat_join_request;
  if (!memberUpdate) {
    return res.json({ ok: true, ignored: true });
  }

  const inviteUrl = memberUpdate.invite_link?.invite_link;
  const tgUser = memberUpdate.new_chat_member?.user || memberUpdate.from;
  const newStatus = memberUpdate.new_chat_member?.status;

  // For chat_member, only trigger when user actually became a member
  if (update.chat_member && !['member', 'administrator', 'creator'].includes(newStatus)) {
    return res.json({ ok: true, ignoredStatus: newStatus });
  }

  if (!inviteUrl) {
    return res.json({ ok: true, noInviteLink: true });
  }

  const logRow = db
    .prepare('SELECT * FROM visitor_logs WHERE invite_link = ? ORDER BY id DESC LIMIT 1')
    .get(inviteUrl);

  if (!logRow) {
    return res.json({ ok: true, unmatchedInvite: true });
  }

  // Prevent duplicate CAPI firing if webhook retries
  if (logRow.status === 'JOINED_TELEGRAM') {
    return res.json({ ok: true, alreadyProcessed: true });
  }

  let capiSent = logRow.capi_sent;
  let capiStatus = logRow.capi_status;

  if (!capiSent) {
    const transient = transientEventIps.get(logRow.event_id);
    const capiResult = await sendMetaCapiEvent({
      pixelId: settings.meta_pixel_id,
      accessToken: settings.meta_capi_token,
      testEventCode: settings.meta_test_event_code,
      eventName: settings.meta_event_name || 'Subscribe',
      eventId: logRow.event_id,
      clientIp: transient?.ip,
      clientUserAgent: logRow.user_agent,
      fbp: logRow.fbp,
      fbc: logRow.fbc,
      fbclid: logRow.fbclid,
      externalId: logRow.session_id,
      customData: {
        page_slug: logRow.page_slug,
        telegram_verified: true,
        utm_campaign: logRow.utm_campaign || undefined,
      },
    });
    capiSent = capiResult.sent ? 1 : 0;
    capiStatus = capiResult.skipped ? 'SKIPPED_NOT_CONFIGURED' : capiResult.status || capiResult.reason;
  }

  db.prepare(`
    UPDATE visitor_logs
    SET status = 'JOINED_TELEGRAM',
        telegram_user_id = ?,
        capi_sent = ?,
        capi_status = ?,
        joined_at = datetime('now')
    WHERE id = ?
  `).run(String(tgUser?.id || ''), capiSent, capiStatus, logRow.id);

  return res.json({ ok: true, matchedEventId: logRow.event_id, capiSent });
});
