import React, { useEffect, useState } from 'react';
import { ShieldCheck, Save, Send, Radio, KeyRound, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../api.js';

export default function SecuritySettingsTab({ settings, pages, onReload, notify }) {
  const [form, setForm] = useState(settings || {});
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [botTestResult, setBotTestResult] = useState(null);

  useEffect(() => {
    setForm(settings || {});
  }, [settings]);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.saveSettings(form);
      await onReload();
      notify('Security & Meta CAPI settings saved!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTestMeta = async () => {
    setTestResult({ loading: true });
    try {
      await api.saveSettings(form);
      const res = await api.testMetaCapi();
      setTestResult(res);
      if (res.sent) notify('Meta CAPI test event received by Facebook!');
      else notify(res.reason || 'Meta CAPI test failed', 'error');
    } catch (err) {
      setTestResult({ sent: false, reason: err.message });
      notify(err.message, 'error');
    }
  };

  const handleTestBot = async () => {
    setBotTestResult({ loading: true });
    try {
      await api.saveSettings(form);
      const defaultChatId = pages?.[0]?.telegram_chat_id || '';
      const res = await api.testTelegramBot(defaultChatId);
      setBotTestResult(res);
      notify(`Connected to bot @${res.bot.username}!`);
    } catch (err) {
      setBotTestResult({ error: err.message });
      notify(err.message, 'error');
    }
  };

  const handleSetWebhook = async () => {
    try {
      await api.saveSettings(form);
      const res = await api.registerWebhook();
      notify(`Webhook registered: ${res.webhookUrl}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Anti-Fake-Click Shield */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-white">Anti-Fake-Click & Bot Firewall (AdNex Shield)</h3>
            <p className="text-xs text-slate-400">
              Stops Meta crawler clicks, scraper bots, headless browsers, and accidental fat-finger taps before any conversion fires.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2">
            Human Verification Gate Mode
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                id: 'silent',
                title: 'Tap-to-Join Anti-Bot Shield (Recommended)',
                desc: 'Direct Telegram tap button protected by server dwell-time, PoW, honeypot & bot firewall.',
              },
              {
                id: 'turnstile',
                title: 'Cloudflare Turnstile + Tap-to-Join',
                desc: 'Adds invisible/smart Cloudflare human verification widget above the join button.',
              },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => set('shield_mode', m.id)}
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  form.shield_mode === m.id
                    ? 'bg-emerald-500/15 border-emerald-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold mb-1">{m.title}</div>
                <div className="text-[11px] opacity-80 leading-relaxed">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field
            label="Min Dwell Time (ms)"
            type="number"
            value={form.min_dwell_ms}
            onChange={(v) => set('min_dwell_ms', v)}
            hint="1200ms blocks instant bots"
          />
          <Field
            label="Max Clicks per IP"
            type="number"
            value={form.rate_limit_max_clicks}
            onChange={(v) => set('rate_limit_max_clicks', v)}
            hint="Rate limit cap"
          />
          <Field
            label="Rate Limit Window (min)"
            type="number"
            value={form.rate_limit_window_min}
            onChange={(v) => set('rate_limit_window_min', v)}
            hint="Rolling window"
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-1 text-sm text-slate-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.block_bots_strict === '1'}
              onChange={(e) => set('block_bots_strict', e.target.checked ? '1' : '0')}
              className="accent-emerald-500 w-4 h-4"
            />
            Strict Bot & Scraper UA Firewall
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.block_desktop_traffic === '1'}
              onChange={(e) => set('block_desktop_traffic', e.target.checked ? '1' : '0')}
              className="accent-emerald-500 w-4 h-4"
            />
            Mobile-Only Traffic (Block Desktop Browsers)
          </label>
        </div>

        {form.shield_mode === 'turnstile' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <Field
              label="Cloudflare Turnstile Site Key"
              value={form.turnstile_site_key}
              onChange={(v) => set('turnstile_site_key', v)}
            />
            <Field
              label="Cloudflare Turnstile Secret Key"
              type="password"
              value={form.turnstile_secret_key}
              onChange={(v) => set('turnstile_secret_key', v)}
            />
          </div>
        )}
      </div>

      {/* Meta Pixel & Conversions API */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white">Meta Pixel & Server-Side Conversions API (CAPI)</h3>
              <p className="text-xs text-slate-400">
                Deduplicated via event_id so Meta only optimizes for verified human users — never fake clicks!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTestMeta}
            className="px-3.5 py-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold hover:bg-sky-500/25 cursor-pointer"
          >
            Send Test CAPI Event
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            label="Meta Pixel ID"
            placeholder="e.g. 123456789012345"
            value={form.meta_pixel_id}
            onChange={(v) => set('meta_pixel_id', v)}
          />
          <Field
            label="Meta Event Name"
            placeholder="Subscribe or Lead"
            value={form.meta_event_name}
            onChange={(v) => set('meta_event_name', v)}
          />
          <Field
            label="Meta Conversions API Access Token"
            type="password"
            placeholder="EAAG..."
            value={form.meta_capi_token}
            onChange={(v) => set('meta_capi_token', v)}
          />
          <Field
            label="Test Event Code (Optional, from Events Manager)"
            placeholder="TEST12345"
            value={form.meta_test_event_code}
            onChange={(v) => set('meta_test_event_code', v)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              When Should Meta Conversion Fire?
            </label>
            <select
              value={form.fire_conversion_mode || 'verified_click'}
              onChange={(e) => set('fire_conversion_mode', e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
            >
              <option value="verified_click">
                On Verified Human Click (Works without Bot)
              </option>
              <option value="telegram_join_only">
                ONLY on Real Telegram Join (AdNex Pro — Requires Bot Admin)
              </option>
            </select>
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-slate-300">
              <input
                type="checkbox"
                checked={form.fire_pixel_on_pageview === '1'}
                onChange={(e) => set('fire_pixel_on_pageview', e.target.checked ? '1' : '0')}
                className="accent-emerald-500 w-4 h-4"
              />
              Fire PageView on verified human browsers
            </label>
          </div>
        </div>

        {testResult && !testResult.loading && (
          <div
            className={`p-3 rounded-xl text-xs border flex items-center gap-2 ${
              testResult.sent
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {testResult.sent ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{testResult.sent ? `Success: ${testResult.status}` : `Error: ${testResult.reason}`}</span>
          </div>
        )}
      </div>

      {/* Telegram Bot Integration */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white">Telegram Bot (Unique Invite Links & True Join Sync)</h3>
              <p className="text-xs text-slate-400">
                Add your bot as Admin in your Telegram channel (with "Invite Users via Link" permission) to generate single-use links & match 100% real joins.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleTestBot}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
            >
              Test Bot
            </button>
            <button
              type="button"
              onClick={handleSetWebhook}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-bold hover:bg-cyan-500/25 cursor-pointer"
            >
              Register Webhook
            </button>
          </div>
        </div>

        <Field
          label="Telegram Bot Token (from @BotFather)"
          type="password"
          placeholder="123456789:ABCdefGHI..."
          value={form.telegram_bot_token}
          onChange={(v) => set('telegram_bot_token', v)}
        />

        {botTestResult && !botTestResult.loading && (
          <div
            className={`p-3 rounded-xl text-xs border ${
              botTestResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {botTestResult.ok
              ? `Bot verified: @${botTestResult.bot.username}${
                  botTestResult.chat ? ` • Channel: ${botTestResult.chat.title}` : ''
                }`
              : `Bot error: ${botTestResult.error}`}
          </div>
        )}

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 space-y-1">
          <div className="font-semibold text-slate-300 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
            Webhook Endpoint (HTTPS required on live server):
          </div>
          <code className="block text-cyan-300 break-all">
            {window.location.origin}/api/telegram/webhook
          </code>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center justify-center gap-2 py-3 px-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        {saving ? 'Saving...' : 'Save All Security & Tracking Settings'}
      </button>
    </form>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder = '', hint = '' }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-300 mb-1.5">{label}</label>
      <input
        type={type}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:border-emerald-500 outline-none"
      />
      {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}
