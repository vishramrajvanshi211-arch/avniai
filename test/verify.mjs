import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';

const tmpData = './data-test-verify';
fs.rmSync(tmpData, { recursive: true, force: true });

const srv = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: '3199', DATA_DIR: tmpData },
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('Server start timeout')), 8000);
  srv.stdout.on('data', (d) => {
    if (d.toString().includes('running!')) {
      clearTimeout(t);
      resolve();
    }
  });
  srv.stderr.on('data', (d) => process.stderr.write(d));
});

const base = 'http://127.0.0.1:3199';
const assert = (cond, msg) => {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
};

try {
  // 1. Health
  const h = await fetch(base + '/health').then((r) => r.json());
  assert(h.ok === true, 'health ok');

  // 2. Meta preview crawler isolation & 1h deduplication
  const crawlerHeaders = {
    'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  };
  const crawlerHtml = await fetch(base + '/', { headers: crawlerHeaders }).then((r) => r.text());
  await fetch(base + '/', { headers: crawlerHeaders }); // repeat crawler hit must deduplicate
  assert(crawlerHtml.includes('og:title'), 'crawler gets OG tags');
  assert(!crawlerHtml.includes('t.me/telegram'), 'crawler does NOT see telegram link');
  assert(!crawlerHtml.includes('fbq('), 'crawler does NOT fire Meta Pixel');

  // 3. Bot UA blocked (logged as SCANNER_BLOCKED, not click-fraud)
  const botRes = await fetch(base + '/', {
    headers: { 'User-Agent': 'HeadlessChrome/120.0' },
  });
  assert(botRes.status === 403, 'HeadlessChrome blocked with 403');

  // 4. Mobile browser gets landing page without exposed t.me link + JS view beacon deduplicates refreshes
  const mobUA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram';
  const pageRes = await fetch(base + '/', { headers: { 'User-Agent': mobUA } });
  assert(pageRes.status === 200, 'mobile browser gets 200');
  const visCookie = (pageRes.headers.get('set-cookie') || '').split(';')[0];
  const pageHtml = await pageRes.text();
  assert(!pageHtml.includes('https://t.me/telegram'), 't.me link NOT exposed in HTML');
  const tokenMatch = pageHtml.match(/"token":"([^"]+)"/);
  assert(tokenMatch && tokenMatch[1], 'challenge token present');
  const token = tokenMatch[1];
  const payload = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());
  const pow = crypto
    .createHash('sha256')
    .update('adx:' + payload.n)
    .digest('hex')
    .slice(0, 12);

  // Simulate human browser sending view beacon twice (page refresh) -> should count ONLY 1 view
  await fetch(base + '/api/view-beacon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': mobUA, Cookie: visCookie },
    body: JSON.stringify({ token, slug: 'deals-vip', webdriver: false, screen: { w: 390, h: 844 } }),
  });
  const beacon2 = await fetch(base + '/api/view-beacon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': mobUA, Cookie: visCookie },
    body: JSON.stringify({ token, slug: 'deals-vip', webdriver: false, screen: { w: 390, h: 844 } }),
  }).then((r) => r.json());
  assert(beacon2.deduplicated === true, 'refresh view beacon deduplicated');

  // 5. Fast click blocked (< 800ms)
  const fastRes = await fetch(base + '/api/verify-click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': mobUA },
    body: JSON.stringify({
      token,
      slug: 'deals-vip',
      honeypot: '',
      webdriver: false,
      screen: { w: 390, h: 844 },
      interactions: 3,
      pow,
    }),
  });
  assert(fastRes.status === 400, 'fast click under 800ms blocked');

  // 6. Wait 950ms then verify human click succeeds
  await new Promise((r) => setTimeout(r, 950));
  const okRes = await fetch(base + '/api/verify-click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': mobUA },
    body: JSON.stringify({
      token,
      slug: 'deals-vip',
      honeypot: '',
      webdriver: false,
      screen: { w: 390, h: 844 },
      interactions: 4,
      pow,
    }),
  });
  const okData = await okRes.json();
  assert(
    okRes.status === 200 && okData.ok && okData.redirectUrl === 'https://t.me/telegram',
    'human verified click returns redirect'
  );

  // 7. Replay of same token blocked
  const replayRes = await fetch(base + '/api/verify-click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': mobUA },
    body: JSON.stringify({
      token,
      slug: 'deals-vip',
      honeypot: '',
      webdriver: false,
      screen: { w: 390, h: 844 },
      interactions: 4,
      slid: true,
      pow,
    }),
  });
  assert(replayRes.status === 403, 'token replay blocked');

  // 8. Honeypot trap bans IP
  const pageRes2 = await fetch(base + '/', { headers: { 'User-Agent': mobUA } });
  const token2 = (await pageRes2.text()).match(/"token":"([^"]+)"/)[1];
  const p2 = JSON.parse(Buffer.from(token2.split('.')[0], 'base64url').toString());
  const pow2 = crypto.createHash('sha256').update('adx:' + p2.n).digest('hex').slice(0, 12);
  const hpRes = await fetch(base + '/api/verify-click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': mobUA },
    body: JSON.stringify({
      token: token2,
      slug: 'deals-vip',
      honeypot: 'http://spam-bot.xyz',
      webdriver: false,
      screen: { w: 390, h: 844 },
      interactions: 2,
      slid: true,
      pow: pow2,
    }),
  });
  assert(hpRes.status === 403, 'honeypot triggered 403');
  const bannedGet = await fetch(base + '/', { headers: { 'User-Agent': mobUA } });
  assert(bannedGet.status === 403, 'banned IP blocked on subsequent GET');

  // 9. Admin auth & API
  const unauth = await fetch(base + '/api/admin/analytics');
  assert(unauth.status === 401, 'unauthenticated admin API rejected');

  const loginRes = await fetch(base + '/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'Admin@12345' }),
  });
  assert(loginRes.status === 200, 'admin login ok');
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];

  const analytics = await fetch(base + '/api/admin/analytics', {
    headers: { Cookie: cookie },
  }).then((r) => r.json());
  assert(
    analytics.funnel.pageViews === 1 &&
      analytics.funnel.previewCrawlers === 1 &&
      analytics.funnel.verifiedClicks >= 1 &&
      analytics.funnel.blockedTotal === 3,
    'analytics deduplicated views (1), crawlers (1), and isolated scanner noise (blockedTotal=3: fast+replay+honeypot)'
  );

  // 10. Settings & Page update via Admin API (including hero_ratio)
  const pagesRes = await fetch(base + '/api/admin/pages', {
    headers: { Cookie: cookie },
  }).then((r) => r.json());
  assert(pagesRes.pages.length === 1 && pagesRes.pages[0].slug === 'deals-vip', 'default page seeded');

  const putRes = await fetch(base + '/api/admin/pages/' + pagesRes.pages[0].id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ hero_image_url: '/icons/icon-512.png', hero_ratio: '4:5' }),
  }).then((r) => r.json());
  assert(putRes.ok && putRes.page.hero_ratio === '4:5', 'hero_ratio saved in DB');

  await fetch(base + '/api/admin/clear-bans', { method: 'POST', headers: { Cookie: cookie } });
  const updatedPageHtml = await fetch(base + '/', { headers: { 'User-Agent': mobUA } }).then((r) => r.text());
  assert(updatedPageHtml.includes('aspect-ratio:4 / 5'), 'landing page renders 4:5 hero ratio');

  const adminPage = await fetch(base + '/admin');
  assert(adminPage.status === 200, 'admin panel serves 200');
  const adminHtml = await adminPage.text();
  assert(adminHtml.includes('AdShield Admin App'), 'built-in Admin App served');

  // 11. PWA Manifest, Service Worker, and Icons
  const manifest = await fetch(base + '/admin/manifest.webmanifest');
  assert(manifest.status === 200, 'PWA manifest serves 200');
  const manifestJson = await manifest.json();
  assert(manifestJson.display === 'standalone' && manifestJson.start_url === '/admin', 'PWA standalone config ok');

  const sw = await fetch(base + '/admin/sw.js');
  assert(sw.status === 200, 'PWA service worker serves 200');

  const icon192 = await fetch(base + '/icons/icon-192.png');
  assert(icon192.status === 200, 'PWA 192 icon serves 200');

  console.log('ALL_TESTS_PASSED', JSON.stringify(analytics.funnel));
} finally {
  srv.kill();
  await new Promise((r) => setTimeout(r, 300));
  fs.rmSync(tmpData, { recursive: true, force: true });
}
