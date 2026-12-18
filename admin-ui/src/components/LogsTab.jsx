import React, { useState } from 'react';
import { Download, Trash2, Search } from 'lucide-react';
import { api } from '../api.js';

export default function LogsTab({ logs, onRefresh, notify }) {
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const filtered = (logs || []).filter((l) => {
    if (filter === 'BLOCKED' && !l.status.startsWith('BLOCKED_')) return false;
    if (filter !== 'ALL' && filter !== 'BLOCKED' && l.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        String(l.block_reason || '').toLowerCase().includes(q) ||
        String(l.utm_campaign || '').toLowerCase().includes(q) ||
        String(l.fbclid || '').toLowerCase().includes(q) ||
        String(l.status || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleClearBans = async () => {
    if (!confirm('Clear all temporary IP bans?')) return;
    await api.clearBans();
    await onRefresh();
    notify('Temporary IP bans cleared.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['ALL', 'BLOCKED', 'VERIFIED_CLICK', 'JOINED_TELEGRAM', 'PAGE_VIEW', 'PREVIEW_CRAWLER'].map(
            (f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  filter === f
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search fbclid / reason..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white outline-none focus:border-emerald-500"
            />
          </div>
          <a
            href="/api/admin/logs/export"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
          <button
            onClick={handleClearBans}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Bans
          </button>
        </div>
      </div>

      <div className="bg-slate-900/75 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-4">Time (UTC)</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3">Details / Block Reason</th>
              <th className="py-3 px-3">Dwell</th>
              <th className="py-3 px-3">Device</th>
              <th className="py-3 px-3">Campaign</th>
              <th className="py-3 px-4">Meta CAPI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filtered.map((row) => (
              <tr key={row.id} className="hover:bg-slate-800/30">
                <td className="py-2.5 px-4 font-mono text-slate-400 whitespace-nowrap">
                  {row.created_at}
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <StatusPill status={row.status} />
                </td>
                <td className="py-2.5 px-3 text-slate-300 max-w-xs truncate">
                  {row.block_reason || (row.fbclid ? `fbclid: ${row.fbclid.slice(0, 18)}...` : '—')}
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-400">
                  {row.dwell_ms ? `${row.dwell_ms}ms` : '—'}
                </td>
                <td className="py-2.5 px-3 text-slate-300">{row.device_type}</td>
                <td className="py-2.5 px-3 text-slate-300">{row.utm_campaign || '—'}</td>
                <td className="py-2.5 px-4 font-mono text-[11px]">
                  {row.capi_sent ? (
                    <span className="text-emerald-400">SENT ({row.capi_status})</span>
                  ) : (
                    <span className="text-slate-500">{row.capi_status || '—'}</span>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  No logs match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  let cls = 'bg-slate-800 text-slate-300';
  if (status.startsWith('BLOCKED_')) cls = 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
  else if (status === 'JOINED_TELEGRAM') cls = 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
  else if (status === 'VERIFIED_CLICK') cls = 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  else if (status === 'PREVIEW_CRAWLER') cls = 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  else if (status === 'PAGE_VIEW') cls = 'bg-sky-500/15 text-sky-300 border border-sky-500/30';

  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>{status}</span>;
}
