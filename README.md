# AdShield TG — Anti-Fake-Click Telegram Landing Page & Admin Studio

Built for **Meta Ads (Facebook & Instagram) -> Telegram Channel** growth with **AdNex Pages-style anti-fake-click security**, SQLite persistence, and a live Admin Panel.

## Key Anti-Fake-Click & Security Features

1. **Zero Link Exposure in HTML**: The `https://t.me/...` link is **never** rendered in the landing page HTML or client bundle. Bots and scrapers cannot extract or follow it.
2. **Ad-Preview Crawler Isolation**: Meta's link preview crawlers (`facebookexternalhit`, `Facebot`, `Meta-ExternalAgent`) receive clean OpenGraph metadata (`og:title`, `og:description`, `og:image`) **without** firing Meta Pixel or inflating click metrics.
3. **Strict Bot & Headless Browser Firewall**: Blocks scrapers, curl/python/playwright/puppeteer/selenium, empty user-agents, `navigator.webdriver === true`, and zero-screen headless environments.
4. **Honeypot Traps**: Invisible offscreen links (`/api/trap-link`) and form fields automatically detect and temporarily ban bots for 24 hours.
5. **Cryptographic Challenge Token + Server-Measured Dwell Time**:
   - Issues an HMAC-SHA256 signed single-use challenge token bound to IP+UA hash.
   - Measures dwell time **on the server** (`Date.now() - token.iat`), blocking instant bot clicks and accidental fat-finger bounces.
   - Requires browser WebCrypto proof-of-execution (`pow`) and real human interaction events.
6. **3 Human Verification Shield Modes**:
   - **Slide-to-Unlock (Recommended)**: Eliminates accidental Instagram/Facebook Reels taps.
   - **Silent Behavioral Shield**: Seamless button click protected by dwell time, honeypot, and interaction checks.
   - **Cloudflare Turnstile**: Optional Turnstile human check before redirect.
7. **Meta Pixel + Server-Side Conversions API (CAPI) Deduplication**:
   - Fires `Subscribe` / `Lead` via CAPI + Browser Pixel with matching `event_id` so Meta never double-counts and never optimizes for bots.
8. **True Join Tracking via Telegram Bot (AdNex Pro Mode)**:
   - When connected to your Telegram Bot (as Channel Admin), generates a **single-use invite link** (`member_limit: 1`) per verified visitor and fires Meta CAPI **only after Telegram confirms the real join via webhook**!

## Local Run & Build

```bash
npm install
npm run build
npm start
```

- **Public Landing Page**: `http://localhost:3000/`
- **Admin Panel**: `http://localhost:3000/admin`
- **Default Admin Login**: `admin` / `Admin@12345` *(Change immediately inside Admin Account tab!)*

## Deployment (Render / Railway / VPS)

- **Render**: Use `render.yaml` (includes persistent `/data` disk for SQLite & uploaded images).
- **Railway**: Use `railway.json` and attach a Volume mounted at `/app/data` (`DATA_DIR=/app/data`).
- **VPS / Docker**:
  ```bash
  docker build -t adshield-tg .
  docker run -d -p 3000:3000 -v adshield_data:/app/data --env-file .env adshield-tg
  ```
