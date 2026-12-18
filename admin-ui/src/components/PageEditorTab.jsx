import React, { useEffect, useState } from 'react';
import {
  Save,
  Plus,
  Trash2,
  Upload,
  ExternalLink,
  Smartphone,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import { api } from '../api.js';

const ACCENT_PRESETS = [
  { name: 'Emerald Loot', color: '#10b981' },
  { name: 'Telegram Sky', color: '#229ED9' },
  { name: 'Gold VIP', color: '#f59e0b' },
  { name: 'Coral Deal', color: '#f43f5e' },
  { name: 'Violet Flash', color: '#8b5cf6' },
];

export default function PageEditorTab({ pages, onReload, notify }) {
  const [selectedId, setSelectedId] = useState(pages[0]?.id || null);
  const [form, setForm] = useState(null);
  const [highlights, setHighlights] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState('');

  useEffect(() => {
    if (!pages.length) return;
    const found = pages.find((p) => p.id === selectedId) || pages[0];
    setSelectedId(found.id);
    setForm({ ...found, is_default: Boolean(found.is_default), is_active: Boolean(found.is_active), use_bot_invites: Boolean(found.use_bot_invites) });
    try {
      const parsed = JSON.parse(found.highlights_json || '[]');
      setHighlights(Array.isArray(parsed) ? parsed : []);
    } catch {
      setHighlights([]);
    }
  }, [pages, selectedId]);

  if (!form) return <div className="text-slate-400 p-6">Loading page builder...</div>;

  const updateField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleUpload = async (field, file) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const res = await api.uploadImage(file);
      updateField(field, res.url);
      notify('Image uploaded! Click Save Changes to publish.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploadingField('');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updatePage(form.id, {
        ...form,
        highlights,
      });
      await onReload();
      notify('Landing page saved to database!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleNewPage = async () => {
    const slug = prompt('Enter URL slug for new campaign page (e.g. amazon-loot):');
    if (!slug) return;
    try {
      const res = await api.createPage({
        ...form,
        slug,
        is_default: false,
      });
      await onReload();
      setSelectedId(res.page.id);
      notify(`Created /p/${res.page.slug}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete landing page "${form.slug}"?`)) return;
    try {
      await api.deletePage(form.id);
      setSelectedId(null);
      await onReload();
      notify('Page deleted.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const liveUrl = form.is_default ? '/' : `/p/${form.slug}`;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Editor Column */}
      <form onSubmit={handleSave} className="xl:col-span-7 space-y-5">
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select
                value={selectedId || ''}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              >
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.brand_name} ({p.is_default ? '/' : `/p/${p.slug}`})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleNewPage}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New Page
              </button>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-semibold hover:bg-sky-500/25"
              >
                Open Live <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {pages.length > 1 && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                  title="Delete page"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Channel / Brand Name"
              value={form.brand_name}
              onChange={(v) => updateField('brand_name', v)}
            />
            <Input
              label="Telegram Handle"
              value={form.handle_text}
              onChange={(v) => updateField('handle_text', v)}
            />
            <Input
              label="URL Slug"
              value={form.slug}
              onChange={(v) => updateField('slug', v)}
            />
            <Input
              label="Top Verified Badge"
              value={form.badge_text}
              onChange={(v) => updateField('badge_text', v)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Hero Headline
            </label>
            <input
              type="text"
              value={form.headline}
              onChange={(e) => updateField('headline', e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Subheadline Description
            </label>
            <textarea
              rows={2}
              value={form.subheadline}
              onChange={(e) => updateField('subheadline', e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Member Count Pill"
              value={form.member_count_text}
              onChange={(v) => updateField('member_count_text', v)}
            />
            <Input
              label="Deals Today Pill"
              value={form.deals_today_text}
              onChange={(v) => updateField('deals_today_text', v)}
            />
            <Input
              label="CTA Button Text"
              value={form.cta_text}
              onChange={(v) => updateField('cta_text', v)}
            />
            <Input
              label="Footer Note"
              value={form.footer_note}
              onChange={(v) => updateField('footer_note', v)}
            />
          </div>

          {/* Photo Uploads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <PhotoUploader
              label="Channel Logo / Avatar Photo"
              value={form.avatar_url}
              uploading={uploadingField === 'avatar_url'}
              onFile={(f) => handleUpload('avatar_url', f)}
              onClear={() => updateField('avatar_url', '')}
            />
            <PhotoUploader
              label="Hero Showcase Photo (Deals Banner)"
              value={form.hero_image_url}
              uploading={uploadingField === 'hero_image_url'}
              onFile={(f) => handleUpload('hero_image_url', f)}
              onClear={() => updateField('hero_image_url', '')}
            />
          </div>

          {/* Hero Aspect Ratio */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              Hero Photo Aspect Ratio
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'auto', label: 'Original (Auto)' },
                { id: '1:1', label: '1:1 Square' },
                { id: '4:5', label: '4:5 Portrait' },
                { id: '4:3', label: '4:3 Landscape' },
                { id: '16:9', label: '16:9 Wide' },
                { id: '9:16', label: '9:16 Story' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => updateField('hero_ratio', r.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                    (form.hero_ratio || 'auto') === r.id
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-400'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              Accent Theme Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map((p) => (
                <button
                  key={p.color}
                  type="button"
                  onClick={() => updateField('accent_color', p.color)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border cursor-pointer ${
                    form.accent_color === p.color
                      ? 'border-white bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-400'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ background: p.color }}
                  />
                  {p.name}
                </button>
              ))}
              <input
                type="color"
                value={form.accent_color || '#10b981'}
                onChange={(e) => updateField('accent_color', e.target.value)}
                className="w-9 h-8 rounded cursor-pointer bg-transparent border-0"
              />
            </div>
          </div>
        </div>

        {/* Telegram Destination */}
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold text-white text-sm">Telegram Destination & AdNex Invite Shield</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Fallback Telegram Channel Link (Hidden from HTML)"
              placeholder="https://t.me/+YourInviteLink"
              value={form.telegram_link}
              onChange={(v) => updateField('telegram_link', v)}
            />
            <Input
              label="Telegram Channel Chat ID (for Bot Unique Links)"
              placeholder="-1001234567890 or @channel"
              value={form.telegram_chat_id || ''}
              onChange={(v) => updateField('telegram_chat_id', v)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={form.use_bot_invites}
                onChange={(e) => updateField('use_bot_invites', e.target.checked)}
                className="accent-emerald-500 w-4 h-4"
              />
              Generate Single-Use Invite Link per User (Requires Bot Token)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => updateField('is_default', e.target.checked)}
                className="accent-emerald-500 w-4 h-4"
              />
              Set as Primary Home Page (/)
            </label>
          </div>
        </div>

        {/* Highlights Builder */}
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-white text-sm">Deal Feature Cards</h3>
            <button
              type="button"
              onClick={() =>
                setHighlights((prev) => [
                  ...prev,
                  { tag: 'NEW DEAL', title: 'Daily Exclusive Offers', desc: 'Verified deals posted live.' },
                ])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Card
            </button>
          </div>

          {highlights.map((item, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Tag (e.g. FLASH LOOT)"
                  value={item.tag || ''}
                  onChange={(e) => {
                    const next = [...highlights];
                    next[idx] = { ...next[idx], tag: e.target.value };
                    setHighlights(next);
                  }}
                  className="w-32 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="Title"
                  value={item.title || ''}
                  onChange={(e) => {
                    const next = [...highlights];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setHighlights(next);
                  }}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setHighlights(highlights.filter((_, i) => i !== idx))}
                  className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                placeholder="Description"
                value={item.desc || ''}
                onChange={(e) => {
                  const next = [...highlights];
                  next[idx] = { ...next[idx], desc: e.target.value };
                  setHighlights(next);
                }}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-300"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving to Database...' : 'Save Landing Page Changes'}
        </button>
      </form>

      {/* Live Mobile Phone Preview */}
      <div className="xl:col-span-5 xl:sticky xl:top-6">
        <div className="flex items-center justify-center gap-2 mb-3 text-xs font-semibold text-slate-400">
          <Smartphone className="w-4 h-4 text-emerald-400" />
          LIVE MOBILE AD PREVIEW
        </div>
        <div className="mx-auto max-w-[360px] rounded-[36px] border-[8px] border-slate-800 bg-[#070b14] p-4 shadow-2xl">
          <div className="w-20 h-1.5 bg-slate-800 rounded-full mx-auto mb-3" />

          <div className="flex items-center justify-between text-[10px] px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-slate-300 mb-3">
            <span className="text-emerald-400 font-bold">● LIVE DEALS ACTIVE</span>
            <span>218 viewing now</span>
          </div>

          <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 text-center space-y-2.5">
            <div className="relative w-16 h-16 mx-auto">
              <div
                className="w-full h-full rounded-full p-0.5"
                style={{ background: `linear-gradient(135deg, ${form.accent_color}, #229ED9)` }}
              >
                {form.avatar_url ? (
                  <img
                    src={form.avatar_url}
                    alt="Avatar"
                    className="w-full h-full rounded-full object-cover bg-slate-950"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center text-emerald-400">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                )}
              </div>
              <CheckCircle2 className="w-5 h-5 text-sky-400 bg-slate-950 rounded-full absolute -right-0.5 bottom-0" />
            </div>

            <div
              className="inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
              style={{
                color: form.accent_color,
                backgroundColor: `${form.accent_color}22`,
                border: `1px solid ${form.accent_color}44`,
              }}
            >
              {form.badge_text}
            </div>

            <h4 className="text-base font-extrabold text-white leading-tight">{form.brand_name}</h4>
            <p className="text-[11px] text-sky-400 font-semibold -mt-1">{form.handle_text}</p>

            <div className="flex flex-wrap justify-center gap-1.5 text-[10px]">
              <span className="px-2 py-0.5 rounded-md bg-white/5 text-slate-200">
                👥 {form.member_count_text}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/5 text-slate-200">
                ⚡ {form.deals_today_text}
              </span>
            </div>

            {form.hero_image_url && (
              <div className="rounded-xl overflow-hidden border border-white/10">
                <img
                  src={form.hero_image_url}
                  alt="Hero"
                  style={{
                    width: '100%',
                    aspectRatio: form.hero_ratio && form.hero_ratio !== 'auto' ? form.hero_ratio.replace(':', ' / ') : undefined,
                    height: form.hero_ratio && form.hero_ratio !== 'auto' ? undefined : 'auto',
                    maxHeight: '280px',
                    objectFit: form.hero_ratio && form.hero_ratio !== 'auto' ? 'cover' : 'contain',
                  }}
                />
              </div>
            )}

            <h5 className="text-sm font-extrabold text-white leading-snug pt-1">
              {form.headline}
            </h5>
            <p className="text-[11px] text-slate-400 leading-relaxed">{form.subheadline}</p>

            <div className="space-y-1.5 text-left pt-1">
              {highlights.slice(0, 3).map((h, i) => (
                <div key={i} className="p-2 rounded-lg bg-white/[0.04] border border-white/5">
                  <div className="flex items-center gap-1.5">
                    {h.tag && (
                      <span
                        className="text-[8px] font-bold px-1.5 py-0.5 rounded"
                        style={{ color: form.accent_color, background: `${form.accent_color}22` }}
                      >
                        {h.tag}
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-slate-100">{h.title}</span>
                  </div>
                  {h.desc && <p className="text-[10px] text-slate-400 mt-0.5">{h.desc}</p>}
                </div>
              ))}
            </div>

            <div
              className="mt-2 py-2.5 px-4 rounded-xl text-xs font-extrabold text-white shadow-lg"
              style={{
                background: `linear-gradient(135deg, #229ED9, ${form.accent_color})`,
              }}
            >
              {form.cta_text}
            </div>
            <p className="text-[10px] text-slate-500">{form.footer_note}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, placeholder = '' }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-400 mb-1.5">{label}</label>
      <input
        type="text"
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:border-emerald-500 outline-none"
      />
    </div>
  );
}

function PhotoUploader({ label, value, uploading, onFile, onClear }) {
  return (
    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-300">{label}</span>
        {value && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-rose-400 hover:underline cursor-pointer"
          >
            Remove
          </button>
        )}
      </div>
      {value && (
        <img
          src={value}
          alt={label}
          className="w-full h-24 object-cover rounded-lg border border-slate-800"
        />
      )}
      <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-dashed border-slate-700 text-xs text-slate-300 cursor-pointer">
        <Upload className="w-3.5 h-3.5 text-emerald-400" />
        {uploading ? 'Uploading...' : 'Upload PNG / JPG / WEBP'}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </label>
    </div>
  );
}
