import { escapeHtml } from './security.js';

function parseHighlights(jsonStr) {
  try {
    const arr = JSON.parse(jsonStr);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function renderCrawlerHtml(page, req) {
  const baseUrl = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.get('host')}`;
  const ogImage = page.hero_image_url || page.avatar_url || '';
  const absImage = ogImage && ogImage.startsWith('/') ? `${baseUrl}${ogImage}` : ogImage;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(page.brand_name)} — ${escapeHtml(page.headline)}</title>
  <meta name="description" content="${escapeHtml(page.subheadline)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(page.brand_name)} | ${escapeHtml(page.badge_text)}" />
  <meta property="og:description" content="${escapeHtml(page.subheadline)}" />
  ${absImage ? `<meta property="og:image" content="${escapeHtml(absImage)}" />` : ''}
</head>
<body style="font-family:system-ui,sans-serif;background:#f3f7fc;color:#0f172a;padding:32px;text-align:center;">
  <h1>${escapeHtml(page.brand_name)}</h1>
  <p>${escapeHtml(page.headline)}</p>
  <p>${escapeHtml(page.subheadline)}</p>
</body>
</html>`;
}

export function renderBlockedHtml(title, message) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="robots" content="noindex,nofollow" />
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#eef6ff 0%,#f8fafc 55%,#e6f2ff 100%);color:#0f172a;font-family:system-ui,-apple-system,sans-serif;padding:24px;">
  <div style="max-width:420px;width:100%;background:#ffffff;border:1px solid rgba(15,23,42,0.08);border-radius:24px;padding:28px;text-align:center;box-shadow:0 18px 45px rgba(15,23,42,0.08);">
    <div style="width:48px;height:48px;margin:0 auto 14px;border-radius:999px;background:#fef2f2;display:flex;align-items:center;justify-content:center;color:#ef4444;font-size:22px;font-weight:700;">!</div>
    <h1 style="margin:0 0 8px;font-size:20px;color:#0f172a;">${escapeHtml(title)}</h1>
    <p style="margin:0;font-size:14px;line-height:1.5;color:#64748b;">${escapeHtml(message)}</p>
  </div>
</body>
</html>`;
}

function getHeroImageStyle(ratio) {
  switch (ratio) {
    case '16:9':
      return 'width:100%;aspect-ratio:16 / 9;object-fit:cover;display:block;';
    case '4:3':
      return 'width:100%;aspect-ratio:4 / 3;object-fit:cover;display:block;';
    case '1:1':
      return 'width:100%;aspect-ratio:1 / 1;object-fit:cover;display:block;';
    case '4:5':
      return 'width:100%;aspect-ratio:4 / 5;object-fit:cover;display:block;';
    case '9:16':
      return 'width:100%;aspect-ratio:9 / 16;max-height:560px;object-fit:cover;display:block;';
    case 'auto':
    default:
      return 'width:100%;height:auto;max-height:560px;object-fit:contain;display:block;';
  }
}

export function renderLandingPage({ page, settings, challengeToken, utm, req, cspNonce = '', isAdminPreview = false }) {
  const highlights = parseHighlights(page.highlights_json);
  const accent = /^#[0-9a-fA-F]{3,8}$/.test(page.accent_color || '')
    ? page.accent_color
    : '#229ED9';

  const pixelId = (settings.meta_pixel_id || '').replace(/[^0-9]/g, '');
  const firePageView = Boolean(pixelId) && settings.fire_pixel_on_pageview === '1';
  const shieldMode = settings.shield_mode === 'turnstile' ? 'turnstile' : 'silent';
  const turnstileSiteKey = settings.turnstile_site_key || '';
  const nonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : '';

  const baseUrl = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.get('host')}`;
  const ogImage = page.hero_image_url || page.avatar_url || '';
  const absImage = ogImage && ogImage.startsWith('/') ? `${baseUrl}${ogImage}` : ogImage;

  const clientConfig = JSON.stringify({
    token: challengeToken,
    slug: page.slug,
    shieldMode,
    minDwellMs: Number(settings.min_dwell_ms || 800),
    hasPixel: Boolean(pixelId),
    turnstileEnabled: shieldMode === 'turnstile' && Boolean(turnstileSiteKey),
    isAdminPreview: Boolean(isAdminPreview),
    utm,
  });

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
  <title>${escapeHtml(page.brand_name)} — ${escapeHtml(page.badge_text)}</title>
  <meta name="description" content="${escapeHtml(page.subheadline)}" />
  <meta name="robots" content="noindex,nofollow" />
  <meta property="og:title" content="${escapeHtml(page.brand_name)} | ${escapeHtml(page.headline)}" />
  <meta property="og:description" content="${escapeHtml(page.subheadline)}" />
  ${absImage ? `<meta property="og:image" content="${escapeHtml(absImage)}" />` : ''}
  ${
    shieldMode === 'turnstile' && turnstileSiteKey
      ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>'
      : ''
  }
  ${
    firePageView
      ? `<script${nonceAttr}>
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${escapeHtml(pixelId)}');
fbq('track', 'PageView');
</script>`
      : ''
  }
  <style>
    :root {
      --accent: ${escapeHtml(accent)};
      --text: #0f172a;
      --muted: #64748b;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0;
      padding: 0;
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    }
    body {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px 16px 32px;
      background: linear-gradient(160deg, #eef6ff 0%, #f8fafc 55%, #e6f2ff 100%);
      overflow-x: hidden;
    }
    .shell {
      width: 100%;
      max-width: 420px;
      position: relative;
    }
    .card {
      background: #ffffff;
      border: 1px solid rgba(15, 23, 42, 0.08);
      border-radius: 28px;
      padding: 28px 22px 24px;
      box-shadow: 0 22px 55px rgba(15, 23, 42, 0.08), 0 4px 14px rgba(34, 158, 217, 0.06);
      text-align: center;
    }
    .avatar-wrap {
      position: relative;
      width: 88px;
      height: 88px;
      margin: 0 auto 14px;
    }
    .avatar-ring {
      width: 100%;
      height: 100%;
      border-radius: 999px;
      padding: 3px;
      background: linear-gradient(135deg, var(--accent), #38bdf8);
      box-shadow: 0 10px 24px color-mix(in srgb, var(--accent) 26%, transparent);
    }
    .avatar-img {
      width: 100%;
      height: 100%;
      border-radius: 999px;
      object-fit: cover;
      background: #f0f9ff;
      display: block;
    }
    .avatar-fallback {
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background: #f0f9ff;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .verified-tick {
      position: absolute;
      right: 1px;
      bottom: 2px;
      width: 25px;
      height: 25px;
      border-radius: 999px;
      background: var(--accent);
      border: 2.5px solid #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.15);
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #0369a1;
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      margin-bottom: 10px;
    }
    .brand-title {
      margin: 0;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #0f172a;
    }
    .meta-line {
      margin-top: 4px;
      font-size: 13px;
      color: #64748b;
      font-weight: 500;
    }
    .meta-handle {
      color: var(--accent);
      font-weight: 600;
    }
    .hero-photo {
      margin-top: 18px;
      border-radius: 18px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      box-shadow: 0 8px 20px rgba(15, 23, 42, 0.05);
    }
    .headline {
      margin: 18px 0 6px;
      font-size: 19px;
      line-height: 1.3;
      font-weight: 800;
      letter-spacing: -0.015em;
      color: #0f172a;
    }
    .subheadline {
      margin: 0 0 18px;
      font-size: 13.5px;
      line-height: 1.5;
      color: #64748b;
    }
    .highlights {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 18px;
      text-align: left;
    }
    .hl-item {
      padding: 11px 13px;
      border-radius: 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .hl-top {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 2px;
    }
    .hl-tag {
      font-size: 10px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 6px;
      background: #e0f2fe;
      color: #0284c7;
    }
    .hl-title {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
    }
    .hl-desc {
      margin: 0;
      font-size: 12px;
      color: #64748b;
    }
    .tg-btn {
      width: 100%;
      border: 0;
      border-radius: 16px;
      padding: 15px 18px;
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.02em;
      color: #ffffff;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      background: var(--accent);
      box-shadow: 0 12px 28px color-mix(in srgb, var(--accent) 36%, transparent);
      transition: transform 0.14s ease, filter 0.14s ease;
    }
    .tg-btn:hover { filter: brightness(1.05); }
    .tg-btn:active { transform: scale(0.985); }
    .tg-btn:disabled { opacity: 0.72; cursor: wait; }
    .status-msg {
      margin-top: 10px;
      padding: 9px 12px;
      border-radius: 12px;
      font-size: 12.5px;
      font-weight: 600;
      display: none;
    }
    .status-msg.err { display: block; background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
    .status-msg.ok { display: block; background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }
    .shield-caption {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      margin-top: 14px;
      font-size: 12px;
      color: #94a3b8;
      font-weight: 500;
    }
    .turnstile-box {
      display: flex;
      justify-content: center;
      margin-bottom: 12px;
    }
    .hp-trap {
      position: absolute !important;
      left: -9999px !important;
      top: -9999px !important;
      width: 1px !important;
      height: 1px !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }
  </style>
</head>
<body>
  <div class="shell">
    <main class="card">
      <div class="avatar-wrap">
        <div class="avatar-ring">
          ${
            page.avatar_url
              ? `<img class="avatar-img" src="${escapeHtml(page.avatar_url)}" alt="${escapeHtml(page.brand_name)}" />`
              : `<div class="avatar-fallback">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="${escapeHtml(accent)}">
                    <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/>
                  </svg>
                </div>`
          }
        </div>
        <span class="verified-tick" title="Verified Channel">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </span>
      </div>

      <span class="badge">${escapeHtml(page.badge_text)}</span>
      <h1 class="brand-title">${escapeHtml(page.brand_name)}</h1>
      <div class="meta-line">
        <span class="meta-handle">${escapeHtml(page.handle_text)}</span> • ${escapeHtml(page.member_count_text)}
      </div>

      ${
        page.hero_image_url
          ? `<div class="hero-photo">
              <img src="${escapeHtml(page.hero_image_url)}" alt="${escapeHtml(page.brand_name)}" style="${getHeroImageStyle(page.hero_ratio)}" />
            </div>`
          : ''
      }

      <h2 class="headline">${escapeHtml(page.headline)}</h2>
      <p class="subheadline">${escapeHtml(page.subheadline)}</p>

      ${
        highlights.length > 0
          ? `<div class="highlights">
              ${highlights
                .map(
                  (item) => `<div class="hl-item">
                    <div class="hl-top">
                      ${item.tag ? `<span class="hl-tag">${escapeHtml(item.tag)}</span>` : ''}
                      <span class="hl-title">${escapeHtml(item.title)}</span>
                    </div>
                    ${item.desc ? `<p class="hl-desc">${escapeHtml(item.desc)}</p>` : ''}
                  </div>`
                )
                .join('')}
            </div>`
          : ''
      }

      <!-- Invisible Bot Honeypot Trap (never touched by humans) -->
      <div class="hp-trap" aria-hidden="true">
        <input type="text" id="hp_website" name="website" tabindex="-1" autocomplete="off" value="" />
        <a href="/api/trap-link" tabindex="-1" rel="nofollow">Join Secret Channel Direct</a>
      </div>

      ${
        shieldMode === 'turnstile' && turnstileSiteKey
          ? `<div class="turnstile-box"><div class="cf-turnstile" data-sitekey="${escapeHtml(turnstileSiteKey)}" data-theme="light"></div></div>`
          : ''
      }

      <button type="button" id="joinBtn" class="tg-btn">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="#fff">
          <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/>
        </svg>
        <span id="joinBtnText">${escapeHtml(page.cta_text)}</span>
      </button>

      <div id="statusMsg" class="status-msg"></div>

      <div class="shield-caption">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="${escapeHtml(accent)}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span>${escapeHtml(page.footer_note)}</span>
      </div>
    </main>
  </div>

  <script${nonceAttr}>
  (function () {
    var cfg = ${clientConfig};
    var loadedAt = Date.now();
    var interactions = 0;
    var submitting = false;

    ['pointerdown', 'touchstart', 'mousemove', 'scroll', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, function () { interactions++; }, { passive: true });
    });

    function getCookie(name) {
      var match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return match ? decodeURIComponent(match[1]) : '';
    }

    // Record 1 deduplicated human page view via JS beacon (skips admin previews & non-JS scanners)
    if (!cfg.isAdminPreview && navigator.webdriver !== true && window.screen && window.screen.width >= 100) {
      fetch('/api/view-beacon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          token: cfg.token,
          slug: cfg.slug,
          webdriver: Boolean(navigator.webdriver),
          screen: { w: window.screen.width, h: window.screen.height },
          utm: cfg.utm,
          fbp: getCookie('_fbp'),
          fbc: getCookie('_fbc'),
        }),
      }).catch(function () {});
    }

    function showStatus(msg, isErr) {
      var el = document.getElementById('statusMsg');
      if (!el) return;
      el.textContent = msg;
      el.className = 'status-msg ' + (isErr ? 'err' : 'ok');
    }

    async function computePow(token) {
      var payload = JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')));
      var data = new TextEncoder().encode('adx:' + payload.n);
      var buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map(function (b) { return b.toString(16).padStart(2, '0'); })
        .join('')
        .slice(0, 12);
    }

    async function verifyAndRedirect() {
      if (submitting) return;
      submitting = true;
      var joinBtn = document.getElementById('joinBtn');
      if (joinBtn) joinBtn.disabled = true;
      showStatus('Verifying human access & opening Telegram...', false);

      var elapsed = Date.now() - loadedAt;
      var waitNeeded = (cfg.minDwellMs || 800) - elapsed + 100;
      if (waitNeeded > 0) {
        await new Promise(function (r) { setTimeout(r, waitNeeded); });
      }

      try {
        var pow = await computePow(cfg.token);
        var tsInput = document.querySelector('input[name="cf-turnstile-response"]');
        var res = await fetch('/api/verify-click', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: cfg.token,
            slug: cfg.slug,
            honeypot: (document.getElementById('hp_website') || {}).value || '',
            webdriver: Boolean(navigator.webdriver),
            screen: { w: window.screen.width, h: window.screen.height },
            interactions: Math.max(interactions, 1),
            turnstileToken: tsInput ? tsInput.value : '',
            pow: pow,
            utm: cfg.utm,
            fbp: getCookie('_fbp'),
            fbc: getCookie('_fbc'),
          }),
        });

        var data = await res.json();
        if (!res.ok || !data.ok) {
          submitting = false;
          if (joinBtn) joinBtn.disabled = false;
          showStatus(data.error || 'Verification failed. Please try again.', true);
          return;
        }

        showStatus('Verified! Opening Telegram...', false);
        if (data.firePixelConversion && typeof window.fbq === 'function') {
          window.fbq('track', data.metaEventName || 'Subscribe', {}, { eventID: data.eventId });
        }

        setTimeout(function () {
          window.location.href = data.redirectUrl;
        }, data.delayMs || 350);
      } catch (err) {
        submitting = false;
        if (joinBtn) joinBtn.disabled = false;
        showStatus('Network error. Please tap again.', true);
      }
    }

    var joinBtn = document.getElementById('joinBtn');
    if (joinBtn) {
      joinBtn.addEventListener('click', function () {
        interactions++;
        verifyAndRedirect();
      });
    }
  })();
  </script>
</body>
</html>`;
}
