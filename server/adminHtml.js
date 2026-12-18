export function renderBuiltinAdminHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#229ED9" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="AdShield Admin" />
  <link rel="manifest" href="/admin/manifest.webmanifest" />
  <link rel="icon" type="image/png" href="/icons/icon-192.png" />
  <link rel="apple-touch-icon" href="/icons/icon-192.png" />
  <title>AdShield TG Studio — Admin App</title>
  <style>
    :root {
      --bg: #f3f7fc;
      --panel: #ffffff;
      --subtle: #f8fafc;
      --border: rgba(15, 23, 42, 0.09);
      --text: #0f172a;
      --muted: #64748b;
      --accent: #229ED9;
      --accent-soft: #e0f2fe;
      --ok: #059669;
      --danger: #e11d48;
      --shadow: 0 12px 32px rgba(15, 23, 42, 0.06);
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      min-height: 100vh;
      background: linear-gradient(160deg, #eef6ff 0%, #f8fafc 55%, #e6f2ff 100%);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1220px; margin: 0 auto; padding: 20px 16px 40px; }
    header {
      position: sticky; top: 0; z-index: 20;
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
    }
    .header-inner { max-width: 1220px; margin: 0 auto; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 11px; }
    .logo {
      width: 38px; height: 38px; border-radius: 12px;
      background: linear-gradient(135deg, #229ED9, #38bdf8);
      color: #ffffff; font-weight: 900;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 6px 16px rgba(34, 158, 217, 0.3);
    }
    .btn {
      border: 1px solid var(--border);
      background: #ffffff;
      color: var(--text);
      padding: 8px 14px;
      border-radius: 11px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex; align-items: center; gap: 6px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      transition: transform 0.12s ease, filter 0.12s ease;
    }
    .btn:hover { background: #f8fafc; }
    .btn:active { transform: scale(0.98); }
    .btn-primary {
      background: var(--accent);
      color: #ffffff;
      border-color: var(--accent);
      box-shadow: 0 6px 18px rgba(34, 158, 217, 0.28);
    }
    .btn-primary:hover { background: #1c8ec4; }
    .btn-sky { background: #f0f9ff; color: #0369a1; border-color: #bae6fd; }
    .btn-sky:hover { background: #e0f2fe; }
    .btn-danger { background: #fff1f2; color: #be123c; border-color: #fecdd3; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
    .tab {
      padding: 9px 16px; border-radius: 12px;
      border: 1px solid var(--border);
      background: #ffffff; color: var(--muted);
      font-size: 12px; font-weight: 700; cursor: pointer;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03);
    }
    .tab:hover { color: var(--text); }
    .tab.active {
      background: var(--accent); color: #ffffff; border-color: var(--accent);
      box-shadow: 0 6px 16px rgba(34, 158, 217, 0.25);
    }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-bottom: 18px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 20px;
      box-shadow: var(--shadow);
    }
    .kpi-val { font-size: 28px; font-weight: 800; margin: 6px 0 4px; color: var(--text); }
    .muted { color: var(--muted); font-size: 12px; }
    label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 5px; }
    input, textarea, select {
      width: 100%; background: #f8fafc;
      border: 1px solid #cbd5e1; color: var(--text);
      border-radius: 11px; padding: 9px 12px; font-size: 13px; outline: none;
    }
    input:focus, textarea:focus, select:focus { border-color: var(--accent); background: #ffffff; box-shadow: 0 0 0 3px rgba(34, 158, 217, 0.12); }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .space > * + * { margin-top: 14px; }
    .banner-warn {
      background: #fffbeb; border: 1px solid #fde68a; color: #92400e;
      padding: 11px 14px; border-radius: 14px; font-size: 12px;
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 16px; gap: 10px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); }
    th { color: var(--muted); font-weight: 700; background: #f8fafc; }
    .pill { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 10px; font-weight: 700; }
    .pill-ok { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .pill-bad { background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; }
    .pill-info { background: #f0f9ff; color: #0369a1; border: 1px solid #bae6fd; }
    .pill-warn { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .toast {
      position: fixed; bottom: 20px; right: 20px; padding: 11px 16px;
      border-radius: 12px; font-size: 12px; font-weight: 700; z-index: 50; display: none;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.14);
    }
    .phone-frame {
      max-width: 340px; margin: 0 auto;
      border: 8px solid #e2e8f0; border-radius: 34px;
      background: linear-gradient(160deg, #eef6ff 0%, #f8fafc 55%, #e6f2ff 100%);
      padding: 14px;
      box-shadow: 0 20px 45px rgba(15, 23, 42, 0.12);
    }
    .phone-card {
      background: #ffffff;
      border: 1px solid rgba(15, 23, 42, 0.08);
      border-radius: 22px;
      padding: 18px 14px;
      text-align: center;
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
    }
    .editor-layout { display: grid; grid-template-columns: 1.35fr 0.9fr; gap: 20px; align-items: start; }
    @media (max-width: 960px) { .editor-layout { grid-template-columns: 1fr; } }
    .login-wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 16px; }
    .login-box {
      width: 100%; max-width: 390px;
      background: #ffffff; border: 1px solid var(--border);
      border-radius: 26px; padding: 30px 24px;
      box-shadow: 0 22px 55px rgba(15, 23, 42, 0.08);
    }
    .chart-bars { display: flex; align-items: flex-end; gap: 10px; height: 150px; padding-top: 12px; overflow-x: auto; }
    .bar-col { flex: 1; min-width: 40px; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; justify-content: flex-end; }
    .bar-group { display: flex; align-items: flex-end; gap: 3px; height: 115px; }
    .bar { width: 9px; border-radius: 4px 4px 0 0; min-height: 4px; }
    code { background: #f1f5f9; padding: 2px 6px; border-radius: 6px; font-size: 11px; color: #0f172a; }
  </style>
</head>
<body>
  <div id="app"></div>
  <div id="toast" class="toast"></div>

  <script>
  (function () {
    let deferredInstallPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const btn = document.getElementById('installAppBtn');
      if (btn) btn.style.display = 'inline-flex';
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin' }).catch(() => {});
    }

    const state = {
      user: null,
      tab: 'analytics',
      days: 7,
      analytics: null,
      pages: [],
      selectedPageId: null,
      settings: {},
      logFilter: 'ALL',
      logSearch: '',
    };

    function toast(msg, isErr) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.style.display = 'block';
      el.style.background = isErr ? '#fff1f2' : '#ecfdf5';
      el.style.border = '1px solid ' + (isErr ? '#fda4af' : '#6ee7b7');
      el.style.color = isErr ? '#be123c' : '#047857';
      clearTimeout(window.__tTimer);
      window.__tTimer = setTimeout(() => { el.style.display = 'none'; }, 3800);
    }

    async function api(url, opts = {}) {
      const res = await fetch(url, {
        credentials: 'same-origin',
        headers: opts.body instanceof FormData ? {} : { 'Content-Type': 'application/json' },
        ...opts,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      return data;
    }

    function esc(s) {
      return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    async function init() {
      try {
        const me = await api('/api/admin/me');
        state.user = me.user;
        await loadData();
      } catch {
        state.user = null;
      }
      render();
    }

    async function loadData() {
      const [a, p, s] = await Promise.all([
        api('/api/admin/analytics?days=' + state.days),
        api('/api/admin/pages'),
        api('/api/admin/settings'),
      ]);
      state.analytics = a;
      state.pages = p.pages || [];
      if (!state.selectedPageId && state.pages.length) state.selectedPageId = state.pages[0].id;
      state.settings = s.settings || {};
    }

    function render() {
      const root = document.getElementById('app');
      if (!state.user) {
        root.innerHTML = renderLogin();
        bindLogin();
        return;
      }
      root.innerHTML = renderDashboard();
      bindDashboard();
    }

    function renderLogin() {
      return \`
      <div class="login-wrap">
        <form id="loginForm" class="login-box space" autocomplete="off">
          <div style="text-align:center;">
            <div class="logo" style="margin:0 auto 12px;width:54px;height:54px;border-radius:16px;">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>
            </div>
            <span class="pill pill-info" style="margin-bottom:6px;">PEARL FROST ADMIN</span>
            <h2 style="margin:0;font-size:20px;font-weight:800;">AdShield Admin App</h2>
            <p class="muted" style="margin:4px 0 0;">Manage Landing Pages, Photos & Meta CAPI</p>
          </div>
          <div id="loginErr" style="display:none;padding:9px;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#be123c;font-size:12px;text-align:center;"></div>
          <div><label>Username</label><input id="lu" name="ad_user" autocomplete="off" value="admin" required /></div>
          <div>
            <label>Password</label>
            <div style="display:flex;gap:6px;">
              <input id="lp" name="ad_pass" type="password" autocomplete="new-password" required placeholder="Default: Admin@12345" style="flex:1;" />
              <button type="button" id="togglePw" class="btn" style="padding:0 12px;">Show</button>
            </div>
          </div>
          <p class="muted" style="margin:0;font-size:11px;text-align:center;">First-time login: <code>admin</code> / <code>Admin@12345</code></p>
          <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;padding:12px;font-size:13px;">Sign In to Studio</button>
        </form>
      </div>\`;
    }

    function bindLogin() {
      const luEl = document.getElementById('lu');
      const lpEl = document.getElementById('lp');
      const toggleBtn = document.getElementById('togglePw');
      if (toggleBtn && lpEl) {
        toggleBtn.onclick = () => {
          const isPw = lpEl.type === 'password';
          lpEl.type = isPw ? 'text' : 'password';
          toggleBtn.textContent = isPw ? 'Hide' : 'Show';
        };
      }
      document.getElementById('loginForm').onsubmit = async (e) => {
        e.preventDefault();
        try {
          const res = await api('/api/admin/login', {
            method: 'POST',
            body: JSON.stringify({ username: luEl.value.trim(), password: lpEl.value }),
          });
          state.user = res.user;
          await loadData();
          render();
        } catch (err) {
          const box = document.getElementById('loginErr');
          box.textContent = err.message;
          box.style.display = 'block';
        }
      };
    }

    function renderDashboard() {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
      return \`
      <header>
        <div class="header-inner">
          <div class="brand">
            <div class="logo">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>
            </div>
            <div>
              <div style="font-weight:800;font-size:15px;">AdShield TG Studio</div>
              <div class="muted" style="font-size:11px;">Pearl Frost Anti-Fake-Click Funnel</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            \${!isStandalone ? '<button id="installAppBtn" class="btn btn-primary" title="Install Admin Panel as Desktop/Mobile App">📲 Install App</button>' : ''}
            <a href="/" target="_blank" class="btn btn-sky">Open Landing Page ↗</a>
            <button id="logoutBtn" class="btn">Logout</button>
          </div>
        </div>
      </header>
      <div class="container">
        \${state.user.mustChangePassword ? \`
          <div class="banner-warn">
            <span>⚠️ Security Notice: You are using the default password. Update it before deploying live.</span>
            <button class="btn btn-primary" data-tab="account">Change Password</button>
          </div>\` : ''}
        <div class="tabs">
          <button class="tab \${state.tab==='analytics'?'active':''}" data-tab="analytics">Analytics & Funnel</button>
          <button class="tab \${state.tab==='editor'?'active':''}" data-tab="editor">Landing Page & Photo</button>
          <button class="tab \${state.tab==='security'?'active':''}" data-tab="security">Shield & Meta CAPI</button>
          <button class="tab \${state.tab==='logs'?'active':''}" data-tab="logs">Traffic & Bot Logs</button>
          <button class="tab \${state.tab==='account'?'active':''}" data-tab="account">Admin Account</button>
        </div>
        <div id="tabBody">
          \${state.tab==='analytics' ? renderAnalytics() : ''}
          \${state.tab==='editor' ? renderEditor() : ''}
          \${state.tab==='security' ? renderSecurity() : ''}
          \${state.tab==='logs' ? renderLogs() : ''}
          \${state.tab==='account' ? renderAccount() : ''}
        </div>
      </div>\`;
    }

    function renderAnalytics() {
      const a = state.analytics;
      if (!a) return '<div class="card">Loading...</div>';
      const f = a.funnel;
      const maxV = Math.max(1, ...a.dailySeries.map(d => Math.max(d.views||0, d.verified||0, d.blocked||0)));
      return \`
      <div class="space">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <h2 style="margin:0;font-size:18px;font-weight:800;">Conversion Funnel & Anti-Fake-Click Shield</h2>
            <p class="muted" style="margin:3px 0 0;">Real humans vs filtered bots, accidental taps & Telegram joins.</p>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn \${state.days===1?'btn-primary':''}" data-days="1">24h</button>
            <button class="btn \${state.days===7?'btn-primary':''}" data-days="7">7d</button>
            <button class="btn \${state.days===30?'btn-primary':''}" data-days="30">30d</button>
            <button id="refreshBtn" class="btn">Refresh</button>
            <button id="resetStatsBtn" class="btn btn-danger">Reset Stats</button>
          </div>
        </div>
        <div class="grid-4">
          <div class="card"><div class="muted">Unique Human Views</div><div class="kpi-val" style="color:#0284c7;">\${f.pageViews}</div><div class="muted">\${f.previewCrawlers} Link preview crawlers isolated</div></div>
          <div class="card"><div class="muted">Verified Human Clicks</div><div class="kpi-val" style="color:#059669;">\${f.verifiedClicks}</div><div class="muted">\${f.verifyRate}% pass rate</div></div>
          <div class="card"><div class="muted">Confirmed TG Joins</div><div class="kpi-val" style="color:#229ED9;">\${f.joinedTelegram}</div><div class="muted">Via Bot single-use links</div></div>
          <div class="card"><div class="muted">Fake / Bot Clicks Blocked</div><div class="kpi-val" style="color:#e11d48;">\${f.blockedTotal}</div><div class="muted">\${f.fakeBlockedRate}% filtered • \${f.bannedIps} IPs banned</div></div>
        </div>
        <div class="grid-2">
          <div class="card">
            <div style="font-weight:700;font-size:13px;margin-bottom:8px;">Daily Views (Blue) vs Verified (Green) vs Blocked (Red)</div>
            \${a.dailySeries.length === 0 ? '<p class="muted">No traffic yet. Visit / to test.</p>' : \`
              <div class="chart-bars">
                \${a.dailySeries.map(d => \`
                  <div class="bar-col">
                    <div class="bar-group">
                      <div class="bar" style="background:#38bdf8;height:\${Math.max(4,(d.views/maxV)*100)}%" title="Views: \${d.views}"></div>
                      <div class="bar" style="background:#10b981;height:\${Math.max(4,(d.verified/maxV)*100)}%" title="Verified: \${d.verified}"></div>
                      <div class="bar" style="background:#f43f5e;height:\${Math.max(4,(d.blocked/maxV)*100)}%" title="Blocked: \${d.blocked}"></div>
                    </div>
                    <span class="muted" style="font-size:10px;">\${esc(d.day.slice(5))}</span>
                  </div>\`).join('')}
              </div>\`}
          </div>
          <div class="card">
            <div style="font-weight:700;font-size:13px;margin-bottom:10px;">Fake Click Block Reasons</div>
            \${a.blockBreakdown.length === 0 ? '<p class="muted">No fake clicks blocked yet.</p>' : a.blockBreakdown.map(b => \`
              <div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border);font-size:12px;">
                <code>\${esc(b.status)}</code>
                <span class="pill pill-bad">\${b.count}</span>
              </div>\`).join('')}
          </div>
        </div>
      </div>\`;
    }

    function getActivePage() {
      return state.pages.find(p => p.id === state.selectedPageId) || state.pages[0];
    }

    function heroImgStyle(ratio) {
      if (ratio === '16:9') return 'width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px;margin-top:12px;border:1px solid #e2e8f0;display:block;';
      if (ratio === '4:3') return 'width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:14px;margin-top:12px;border:1px solid #e2e8f0;display:block;';
      if (ratio === '1:1') return 'width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:14px;margin-top:12px;border:1px solid #e2e8f0;display:block;';
      if (ratio === '4:5') return 'width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:14px;margin-top:12px;border:1px solid #e2e8f0;display:block;';
      if (ratio === '9:16') return 'width:100%;aspect-ratio:9/16;max-height:420px;object-fit:cover;border-radius:14px;margin-top:12px;border:1px solid #e2e8f0;display:block;';
      return 'width:100%;height:auto;max-height:380px;object-fit:contain;border-radius:14px;margin-top:12px;border:1px solid #e2e8f0;display:block;';
    }

    function renderEditor() {
      const p = getActivePage();
      if (!p) return '<div class="card">No pages found.</div>';
      const accent = p.accent_color || '#229ED9';
      const ratio = p.hero_ratio || 'auto';
      const ratios = [
        { id: 'auto', label: 'Original (Auto)' },
        { id: '1:1', label: '1:1 Square' },
        { id: '4:5', label: '4:5 Portrait' },
        { id: '4:3', label: '4:3 Landscape' },
        { id: '16:9', label: '16:9 Wide' },
        { id: '9:16', label: '9:16 Story' },
      ];
      return \`
      <div class="editor-layout">
        <form id="pageForm" class="card space">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <select id="pageSelect" style="width:auto;min-width:210px;">
              \${state.pages.map(pg => \`<option value="\${pg.id}" \${pg.id===p.id?'selected':''}>\${esc(pg.brand_name)} (\${pg.is_default?'/':'/p/'+pg.slug})</option>\`).join('')}
            </select>
            <div style="display:flex;gap:8px;">
              <button type="button" id="newPageBtn" class="btn">+ New Page</button>
              <a href="\${p.is_default?'/':'/p/'+esc(p.slug)}" target="_blank" class="btn btn-sky">Open Live ↗</a>
            </div>
          </div>

          <div class="form-grid">
            <div><label>Brand / Channel Name</label><input name="brand_name" value="\${esc(p.brand_name)}" /></div>
            <div><label>Telegram Handle</label><input name="handle_text" value="\${esc(p.handle_text)}" /></div>
            <div><label>URL Slug</label><input name="slug" value="\${esc(p.slug)}" /></div>
            <div><label>Top Badge Text</label><input name="badge_text" value="\${esc(p.badge_text)}" /></div>
          </div>
          <div><label>Hero Headline</label><input name="headline" value="\${esc(p.headline)}" /></div>
          <div><label>Subheadline</label><textarea name="subheadline" rows="2">\${esc(p.subheadline)}</textarea></div>
          <div class="form-grid">
            <div><label>Subscribers Line</label><input name="member_count_text" value="\${esc(p.member_count_text)}" /></div>
            <div><label>CTA Button Text</label><input name="cta_text" value="\${esc(p.cta_text)}" /></div>
            <div><label>Footer Shield Note</label><input name="footer_note" value="\${esc(p.footer_note)}" /></div>
          </div>

          <div class="form-grid">
            <div class="card" style="padding:12px;background:#f8fafc;box-shadow:none;">
              <label>Channel Logo / Avatar Photo</label>
              \${p.avatar_url ? \`<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;"><img src="\${esc(p.avatar_url)}" style="width:52px;height:52px;object-fit:cover;border-radius:999px;" /><button type="button" id="clearAvatarBtn" class="btn btn-danger" style="padding:4px 8px;">Remove</button></div>\` : ''}
              <input type="hidden" name="avatar_url" value="\${esc(p.avatar_url)}" />
              <input type="file" id="avatarUpload" accept="image/*" />
            </div>
            <div class="card" style="padding:12px;background:#f8fafc;box-shadow:none;">
              <label>Hero Showcase Photo (Main Image)</label>
              \${p.hero_image_url ? \`<div style="margin-bottom:8px;"><img src="\${esc(p.hero_image_url)}" style="width:100%;max-height:140px;object-fit:contain;border-radius:10px;background:#fff;" /><button type="button" id="clearHeroBtn" class="btn btn-danger" style="margin-top:6px;padding:4px 8px;">Remove</button></div>\` : ''}
              <input type="hidden" name="hero_image_url" value="\${esc(p.hero_image_url)}" />
              <input type="file" id="heroUpload" accept="image/*" />
              <div style="margin-top:10px;">
                <label style="margin-bottom:6px;">Hero Photo Ratio</label>
                <input type="hidden" name="hero_ratio" value="\${esc(ratio)}" />
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  \${ratios.map(r => \`<button type="button" class="btn \${ratio===r.id?'btn-primary':''}" data-ratio="\${r.id}" style="padding:5px 10px;font-size:11px;">\${r.label}</button>\`).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="form-grid">
            <div><label>Button &amp; Ring Accent Color</label><input type="color" name="accent_color" value="\${esc(accent)}" style="height:40px;padding:4px;" /></div>
            <div><label>Telegram Channel Link (Hidden from HTML)</label><input name="telegram_link" value="\${esc(p.telegram_link)}" /></div>
            <div><label>Telegram Chat ID (For Bot Single-Use Links)</label><input name="telegram_chat_id" value="\${esc(p.telegram_chat_id)}" placeholder="-1001234567890" /></div>
          </div>

          <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12px;">
            <label style="display:flex;align-items:center;gap:7px;"><input type="checkbox" name="use_bot_invites" \${p.use_bot_invites?'checked':''} style="width:auto;" /> Single-Use Bot Invite Links</label>
            <label style="display:flex;align-items:center;gap:7px;"><input type="checkbox" name="is_default" \${p.is_default?'checked':''} style="width:auto;" /> Primary Home Page (/)</label>
          </div>

          <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;padding:12px;">Save Landing Page to Database</button>
        </form>

        <div class="card">
          <div class="muted" style="text-align:center;margin-bottom:10px;font-weight:700;">LIVE PEARL FROST PREVIEW</div>
          <div class="phone-frame">
            <div class="phone-card">
              \${p.avatar_url ? \`<img src="\${esc(p.avatar_url)}" style="width:68px;height:68px;border-radius:999px;object-fit:cover;border:3px solid \${esc(accent)};" />\` : \`<div style="width:64px;height:64px;border-radius:999px;background:#f0f9ff;border:2px solid \${esc(accent)};margin:0 auto;display:flex;align-items:center;justify-content:center;"><svg width="26" height="26" viewBox="0 0 24 24" fill="\${esc(accent)}"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg></div>\`}
              <div style="margin-top:8px;"><span class="pill pill-info">\${esc(p.badge_text)}</span></div>
              <div style="font-size:17px;font-weight:800;margin-top:5px;color:#0f172a;">\${esc(p.brand_name)}</div>
              <div style="font-size:11px;color:#64748b;margin-top:2px;"><span style="color:\${esc(accent)};font-weight:600;">\${esc(p.handle_text)}</span> • \${esc(p.member_count_text)}</div>
              \${p.hero_image_url ? \`<img src="\${esc(p.hero_image_url)}" style="\${heroImgStyle(ratio)}" />\` : ''}
              <div style="font-size:15px;font-weight:800;margin-top:12px;color:#0f172a;">\${esc(p.headline)}</div>
              <div class="muted" style="font-size:11.5px;margin-top:5px;">\${esc(p.subheadline)}</div>
              <div style="margin-top:14px;padding:12px;border-radius:14px;font-weight:800;font-size:12.5px;color:#fff;background:\${esc(accent)};box-shadow:0 8px 20px rgba(34,158,217,0.3);">\${esc(p.cta_text)}</div>
              <div style="font-size:10.5px;color:#94a3b8;margin-top:10px;">🛡️ \${esc(p.footer_note)}</div>
            </div>
          </div>
        </div>
      </div>\`;
    }

    function renderSecurity() {
      const s = state.settings;
      return \`
      <form id="secForm" class="space" style="max-width:860px;">
        <div class="card space">
          <h3 style="margin:0;font-size:15px;">Anti-Fake-Click &amp; Bot Firewall (AdNex Shield)</h3>
          <div class="form-grid">
            <div>
              <label>Human Verification Shield Mode</label>
              <select name="shield_mode">
                <option value="silent" \${s.shield_mode!=='turnstile'?'selected':''}>Tap-to-Join Anti-Bot Shield (Dwell + PoW + Honeypot)</option>
                <option value="turnstile" \${s.shield_mode==='turnstile'?'selected':''}>Cloudflare Turnstile + Tap-to-Join</option>
              </select>
            </div>
            <div><label>Min Dwell Time (ms)</label><input type="number" name="min_dwell_ms" value="\${esc(s.min_dwell_ms)}" /></div>
            <div><label>Max Clicks per IP</label><input type="number" name="rate_limit_max_clicks" value="\${esc(s.rate_limit_max_clicks)}" /></div>
            <div><label>Rate Limit Window (min)</label><input type="number" name="rate_limit_window_min" value="\${esc(s.rate_limit_window_min)}" /></div>
          </div>
          <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12px;">
            <label style="display:flex;align-items:center;gap:7px;"><input type="checkbox" name="block_bots_strict" \${s.block_bots_strict==='1'?'checked':''} style="width:auto;" /> Strict Bot &amp; Scraper UA Firewall</label>
            <label style="display:flex;align-items:center;gap:7px;"><input type="checkbox" name="block_desktop_traffic" \${s.block_desktop_traffic==='1'?'checked':''} style="width:auto;" /> Mobile-Only (Block Desktop Browsers)</label>
          </div>
          <div class="form-grid">
            <div><label>Cloudflare Turnstile Site Key</label><input name="turnstile_site_key" value="\${esc(s.turnstile_site_key)}" /></div>
            <div><label>Cloudflare Turnstile Secret Key</label><input type="password" name="turnstile_secret_key" value="\${esc(s.turnstile_secret_key)}" /></div>
          </div>
        </div>

        <div class="card space">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <h3 style="margin:0;font-size:15px;">Meta Pixel &amp; Server-Side Conversions API (CAPI)</h3>
            <button type="button" id="testMetaBtn" class="btn btn-sky">Send Test CAPI Event</button>
          </div>
          <div class="form-grid">
            <div><label>Meta Pixel ID</label><input name="meta_pixel_id" value="\${esc(s.meta_pixel_id)}" placeholder="123456789012345" /></div>
            <div><label>Meta Event Name</label><input name="meta_event_name" value="\${esc(s.meta_event_name)}" placeholder="Subscribe" /></div>
            <div><label>Meta CAPI Access Token</label><input type="password" name="meta_capi_token" value="\${esc(s.meta_capi_token)}" /></div>
            <div><label>Test Event Code (Optional)</label><input name="meta_test_event_code" value="\${esc(s.meta_test_event_code)}" /></div>
          </div>
          <div class="form-grid">
            <div>
              <label>Conversion Trigger Timing</label>
              <select name="fire_conversion_mode">
                <option value="verified_click" \${s.fire_conversion_mode==='verified_click'?'selected':''}>On Verified Human Click</option>
                <option value="telegram_join_only" \${s.fire_conversion_mode==='telegram_join_only'?'selected':''}>ONLY on Real Telegram Join (AdNex Pro + Bot)</option>
              </select>
            </div>
            <div style="display:flex;align-items:end;padding-bottom:6px;">
              <label style="display:flex;align-items:center;gap:7px;"><input type="checkbox" name="fire_pixel_on_pageview" \${s.fire_pixel_on_pageview==='1'?'checked':''} style="width:auto;" /> Fire PageView on Human Browsers</label>
            </div>
          </div>
        </div>

        <div class="card space">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <h3 style="margin:0;font-size:15px;">Telegram Bot (Unique Single-Use Links &amp; Real Join Webhook)</h3>
            <div style="display:flex;gap:8px;">
              <button type="button" id="testBotBtn" class="btn">Test Bot</button>
              <button type="button" id="setWebhookBtn" class="btn btn-sky">Register Webhook</button>
            </div>
          </div>
          <div><label>Telegram Bot Token (@BotFather)</label><input type="password" name="telegram_bot_token" value="\${esc(s.telegram_bot_token)}" /></div>
          <div class="muted">Webhook URL (HTTPS required when deployed): <code>\${esc(location.origin)}/api/telegram/webhook</code></div>
        </div>

        <button type="submit" class="btn btn-primary" style="padding:12px 26px;">Save All Security &amp; Tracking Settings</button>
      </form>\`;
    }

    function renderLogs() {
      const logs = (state.analytics?.recentLogs || []).filter(l => {
        if (state.logFilter === 'BLOCKED' && !l.status.startsWith('BLOCKED_')) return false;
        if (state.logFilter !== 'ALL' && state.logFilter !== 'BLOCKED' && l.status !== state.logFilter) return false;
        if (state.logSearch) {
          const q = state.logSearch.toLowerCase();
          return String(l.block_reason||'').toLowerCase().includes(q) || String(l.utm_campaign||'').toLowerCase().includes(q) || String(l.fbclid||'').toLowerCase().includes(q);
        }
        return true;
      });
      return \`
      <div class="space">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            \${['ALL','BLOCKED','VERIFIED_CLICK','JOINED_TELEGRAM','PAGE_VIEW','PREVIEW_CRAWLER'].map(f => \`<button class="btn \${state.logFilter===f?'btn-primary':''}" data-lfilter="\${f}">\${f}</button>\`).join('')}
          </div>
          <div style="display:flex;gap:8px;">
            <input id="logSearchInput" value="\${esc(state.logSearch)}" placeholder="Search..." style="width:160px;" />
            <a href="/api/admin/logs/export" class="btn">CSV</a>
            <button id="clearBansBtn" class="btn btn-danger">Clear Bans</button>
          </div>
        </div>
        <div class="card" style="overflow-x:auto;padding:0;">
          <table>
            <thead><tr><th>Time</th><th>Status</th><th>Reason / Details</th><th>Dwell</th><th>Device</th><th>Campaign</th><th>CAPI</th></tr></thead>
            <tbody>
              \${logs.map(r => \`<tr>
                <td class="muted">\${esc(r.created_at)}</td>
                <td><span class="pill \${r.status.startsWith('BLOCKED_')?'pill-bad':r.status==='PREVIEW_CRAWLER'?'pill-warn':r.status==='PAGE_VIEW'?'pill-info':'pill-ok'}">\${esc(r.status)}</span></td>
                <td>\${esc(r.block_reason || (r.fbclid ? 'fbclid:'+r.fbclid.slice(0,14)+'...' : '—'))}</td>
                <td>\${r.dwell_ms ? r.dwell_ms+'ms' : '—'}</td>
                <td>\${esc(r.device_type)}</td>
                <td>\${esc(r.utm_campaign || '—')}</td>
                <td>\${r.capi_sent ? 'SENT' : esc(r.capi_status || '—')}</td>
              </tr>\`).join('')}
              \${logs.length === 0 ? '<tr><td colspan="7" class="muted" style="text-align:center;padding:24px;">No logs found.</td></tr>' : ''}
            </tbody>
          </table>
        </div>
      </div>\`;
    }

    function renderAccount() {
      return \`
      <form id="accForm" class="card space" style="max-width:440px;">
        <h3 style="margin:0;font-size:15px;">Update Admin Credentials</h3>
        <div><label>Username</label><input name="newUsername" value="\${esc(state.user.username)}" required /></div>
        <div><label>Current Password</label><input type="password" name="currentPassword" required /></div>
        <div><label>New Password (min 8 chars)</label><input type="password" name="newPassword" minlength="8" required /></div>
        <button type="submit" class="btn btn-primary">Update Password</button>
      </form>\`;
    }

    function bindDashboard() {
      const installBtn = document.getElementById('installAppBtn');
      if (installBtn) {
        installBtn.onclick = async () => {
          if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            if (choice.outcome === 'accepted') toast('AdShield Admin App installed!');
            deferredInstallPrompt = null;
          } else {
            toast('Browser menu (⋮) -> "Install AdShield TG Admin" / "Add to Home Screen" tap karein!');
          }
        };
      }

      document.getElementById('logoutBtn').onclick = async () => {
        await api('/api/admin/logout', { method: 'POST' });
        state.user = null;
        render();
      };
      document.querySelectorAll('[data-tab]').forEach(el => {
        el.onclick = () => { state.tab = el.dataset.tab; render(); };
      });
      document.querySelectorAll('[data-days]').forEach(el => {
        el.onclick = async () => { state.days = Number(el.dataset.days); await loadData(); render(); };
      });
      const rBtn = document.getElementById('refreshBtn');
      if (rBtn) rBtn.onclick = async () => { await loadData(); render(); toast('Refreshed!'); };
      const resetBtn = document.getElementById('resetStatsBtn');
      if (resetBtn) resetBtn.onclick = async () => {
        if (!confirm('Reset all analytics views, crawler counts, and traffic logs to 0?')) return;
        await api('/api/admin/clear-logs', { method: 'POST' });
        await loadData();
        render();
        toast('All stats and logs reset to 0!');
      };

      if (state.tab === 'editor') {
        document.getElementById('pageSelect').onchange = (e) => {
          state.selectedPageId = Number(e.target.value);
          render();
        };
        document.getElementById('newPageBtn').onclick = async () => {
          const slug = prompt('Enter URL slug (e.g. amazon-deals):');
          if (!slug) return;
          try {
            const p = getActivePage();
            const res = await api('/api/admin/pages', { method: 'POST', body: JSON.stringify({ ...p, slug, is_default: false }) });
            await loadData();
            state.selectedPageId = res.page.id;
            render();
            toast('Created /p/' + res.page.slug);
          } catch (err) { toast(err.message, true); }
        };
        const syncDraftFields = () => {
          const form = document.getElementById('pageForm');
          if (!form) return;
          const p = getActivePage();
          const fd = new FormData(form);
          for (const [k, v] of fd.entries()) {
            if (k in p) p[k] = v;
          }
          p.use_bot_invites = form.use_bot_invites.checked ? 1 : 0;
          p.is_default = form.is_default.checked ? 1 : 0;
        };
        const clearA = document.getElementById('clearAvatarBtn');
        if (clearA) clearA.onclick = () => { syncDraftFields(); getActivePage().avatar_url = ''; render(); };
        const clearH = document.getElementById('clearHeroBtn');
        if (clearH) clearH.onclick = () => { syncDraftFields(); getActivePage().hero_image_url = ''; render(); };
        document.querySelectorAll('[data-ratio]').forEach(btn => {
          btn.onclick = () => {
            syncDraftFields();
            getActivePage().hero_ratio = btn.dataset.ratio;
            render();
          };
        });

        const uploadHandler = (inputId, fieldName) => {
          const el = document.getElementById(inputId);
          if (!el) return;
          el.onchange = async () => {
            const file = el.files?.[0];
            if (!file) return;
            const fd = new FormData();
            fd.append('image', file);
            try {
              const res = await api('/api/admin/upload', { method: 'POST', body: fd });
              syncDraftFields();
              const p = getActivePage();
              p[fieldName] = res.url;
              render();
              toast('Image uploaded! Click Save to publish.');
            } catch (err) { toast(err.message, true); }
          };
        };
        uploadHandler('avatarUpload', 'avatar_url');
        uploadHandler('heroUpload', 'hero_image_url');

        document.getElementById('pageForm').onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = Object.fromEntries(fd.entries());
          payload.use_bot_invites = e.target.use_bot_invites.checked;
          payload.is_default = e.target.is_default.checked;
          try {
            await api('/api/admin/pages/' + getActivePage().id, { method: 'PUT', body: JSON.stringify(payload) });
            await loadData();
            render();
            toast('Landing page saved to database!');
          } catch (err) { toast(err.message, true); }
        };
      }

      if (state.tab === 'security') {
        const saveSec = async (formEl) => {
          const fd = new FormData(formEl);
          const payload = Object.fromEntries(fd.entries());
          payload.block_bots_strict = formEl.block_bots_strict.checked ? '1' : '0';
          payload.block_desktop_traffic = formEl.block_desktop_traffic.checked ? '1' : '0';
          payload.fire_pixel_on_pageview = formEl.fire_pixel_on_pageview.checked ? '1' : '0';
          await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
          await loadData();
        };
        const formEl = document.getElementById('secForm');
        formEl.onsubmit = async (e) => {
          e.preventDefault();
          try { await saveSec(formEl); render(); toast('Security settings saved!'); }
          catch (err) { toast(err.message, true); }
        };
        document.getElementById('testMetaBtn').onclick = async () => {
          try {
            await saveSec(formEl);
            const r = await api('/api/admin/test-meta-capi', { method: 'POST' });
            toast(r.sent ? 'Meta CAPI test sent: ' + r.status : (r.reason || 'Skipped'), !r.sent);
          } catch (err) { toast(err.message, true); }
        };
        document.getElementById('testBotBtn').onclick = async () => {
          try {
            await saveSec(formEl);
            const r = await api('/api/admin/test-telegram-bot', { method: 'POST', body: JSON.stringify({ chatId: getActivePage()?.telegram_chat_id || '' }) });
            toast('Bot connected: @' + r.bot.username);
          } catch (err) { toast(err.message, true); }
        };
        document.getElementById('setWebhookBtn').onclick = async () => {
          try {
            await saveSec(formEl);
            const r = await api('/api/admin/register-telegram-webhook', { method: 'POST' });
            toast('Webhook set: ' + r.webhookUrl);
          } catch (err) { toast(err.message, true); }
        };
      }

      if (state.tab === 'logs') {
        document.querySelectorAll('[data-lfilter]').forEach(el => {
          el.onclick = () => { state.logFilter = el.dataset.lfilter; render(); };
        });
        document.getElementById('logSearchInput').oninput = (e) => { state.logSearch = e.target.value; render(); };
        document.getElementById('clearBansBtn').onclick = async () => {
          await api('/api/admin/clear-bans', { method: 'POST' });
          await loadData();
          render();
          toast('Temporary IP bans cleared.');
        };
      }

      if (state.tab === 'account') {
        document.getElementById('accForm').onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await api('/api/admin/change-password', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
            state.user.mustChangePassword = false;
            await loadData();
            render();
            toast('Admin credentials updated!');
          } catch (err) { toast(err.message, true); }
        };
      }
    }

    init();
  })();
  </script>
</body>
</html>`;
}
