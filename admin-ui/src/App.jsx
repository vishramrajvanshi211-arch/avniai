import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  LayoutTemplate,
  Shield,
  ScrollText,
  UserCog,
  LogOut,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { api } from './api.js';
import AnalyticsTab from './components/AnalyticsTab.jsx';
import PageEditorTab from './components/PageEditorTab.jsx';
import SecuritySettingsTab from './components/SecuritySettingsTab.jsx';
import LogsTab from './components/LogsTab.jsx';
import AccountTab from './components/AccountTab.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState('analytics');
  const [days, setDays] = useState(7);
  const [analytics, setAnalytics] = useState(null);
  const [pages, setPages] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((msg, type = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [a, p, s] = await Promise.all([
        api.getAnalytics(days),
        api.getPages(),
        api.getSettings(),
      ]);
      setAnalytics(a);
      setPages(p.pages || []);
      setSettings(s.settings || {});
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [days, notify]);

  const checkAuth = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (user) loadAll();
  }, [user, loadAll]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400">
        Loading AdShield Admin...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLoggedIn={(u) => setUser(u)} />;
  }

  const tabs = [
    { id: 'analytics', label: 'Analytics & Funnel', icon: BarChart3 },
    { id: 'editor', label: 'Landing Page & Photo', icon: LayoutTemplate },
    { id: 'security', label: 'Shield & Meta CAPI', icon: Shield },
    { id: 'logs', label: 'Traffic & Bot Logs', icon: ScrollText },
    { id: 'account', label: 'Admin Account', icon: UserCog },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center font-black text-slate-950">
              AX
            </div>
            <div>
              <h1 className="font-bold text-sm sm:text-base text-white leading-tight">
                AdShield TG Studio
              </h1>
              <p className="text-[11px] text-slate-400">Anti-Fake-Click Telegram Funnel</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25"
            >
              View Landing Page <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              onClick={async () => {
                await api.logout();
                setUser(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 text-xs font-semibold hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {user.mustChangePassword && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-200">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              Security Notice: You are using the default password. Please update it before deploying live!
            </span>
            <button
              onClick={() => setTab('account')}
              className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold shrink-0 cursor-pointer"
            >
              Change Now
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                    : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Tab Content */}
        {tab === 'analytics' && (
          <AnalyticsTab
            analytics={analytics}
            days={days}
            setDays={setDays}
            onRefresh={loadAll}
            loading={loading}
          />
        )}
        {tab === 'editor' && (
          <PageEditorTab pages={pages} onReload={loadAll} notify={notify} />
        )}
        {tab === 'security' && (
          <SecuritySettingsTab
            settings={settings}
            pages={pages}
            onReload={loadAll}
            notify={notify}
          />
        )}
        {tab === 'logs' && (
          <LogsTab logs={analytics?.recentLogs || []} onRefresh={loadAll} notify={notify} />
        )}
        {tab === 'account' && (
          <AccountTab user={user} onUpdated={checkAuth} notify={notify} />
        )}
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-xs font-bold shadow-2xl border ${
            toast.type === 'error'
              ? 'bg-rose-950 border-rose-500 text-rose-200'
              : 'bg-emerald-950 border-emerald-500 text-emerald-200'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function LoginScreen({ onLoggedIn }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(username, password);
      onLoggedIn(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-3xl p-7 space-y-4 shadow-2xl"
      >
        <div className="text-center space-y-1">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 mx-auto flex items-center justify-center font-black text-slate-950 text-lg mb-2">
            AX
          </div>
          <h1 className="text-lg font-extrabold text-white">AdShield Admin Login</h1>
          <p className="text-xs text-slate-400">Sign in to manage landing pages & Meta CAPI</p>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 text-center">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Username</label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
