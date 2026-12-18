import React from 'react';
import {
  ShieldAlert,
  Users,
  MousePointerClick,
  Send,
  Bot,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';

export default function AnalyticsTab({ analytics, days, setDays, onRefresh, loading }) {
  if (!analytics) {
    return (
      <div className="p-8 text-center text-slate-400">
        Loading funnel analytics...
      </div>
    );
  }

  const { funnel, blockBreakdown, dailySeries, devices, campaigns } = analytics;
  const maxDayVal = Math.max(
    1,
    ...dailySeries.map((d) => Math.max(d.views || 0, d.blocked || 0, d.verified || 0))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Conversion Funnel & Anti-Fake-Click Shield</h2>
          <p className="text-sm text-slate-400">
            Real human visitors vs filtered bots, accidental taps, and verified Telegram joins.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[1, 7, 30].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                days === d
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {d === 1 ? '24h' : `${d}d`}
            </button>
          ))}
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon={<Users className="w-5 h-5 text-sky-400" />}
          label="Human Page Views"
          value={funnel.pageViews}
          sub={`${funnel.previewCrawlers} Meta/Ad crawlers isolated`}
          accent="sky"
        />
        <KpiCard
          icon={<MousePointerClick className="w-5 h-5 text-emerald-400" />}
          label="Verified Human Clicks"
          value={funnel.verifiedClicks}
          sub={`${funnel.verifyRate}% human pass rate`}
          accent="emerald"
        />
        <KpiCard
          icon={<Send className="w-5 h-5 text-cyan-400" />}
          label="Confirmed TG Joins"
          value={funnel.joinedTelegram}
          sub="Via Bot single-use invite links"
          accent="cyan"
        />
        <KpiCard
          icon={<ShieldAlert className="w-5 h-5 text-rose-400" />}
          label="Fake / Bot Clicks Blocked"
          value={funnel.blockedTotal}
          sub={`${funnel.fakeBlockedRate}% junk filtered • ${funnel.bannedIps} IPs banned`}
          accent="rose"
        />
      </div>

      {/* Chart + Block Reasons */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <h3 className="font-semibold text-white text-sm">Daily Traffic vs Fake Clicks Blocked</h3>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" /> Views</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Verified</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> Blocked</span>
            </div>
          </div>

          {dailySeries.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500">
              No traffic recorded in this period yet. Open your landing page to test!
            </div>
          ) : (
            <div className="h-52 flex items-end gap-3 pt-4 overflow-x-auto">
              {dailySeries.map((d) => (
                <div key={d.day} className="flex-1 min-w-[44px] flex flex-col items-center gap-2">
                  <div className="w-full h-36 flex items-end justify-center gap-1">
                    <div
                      title={`Views: ${d.views}`}
                      style={{ height: `${Math.max(4, (d.views / maxDayVal) * 100)}%` }}
                      className="w-3 bg-sky-500/80 rounded-t"
                    />
                    <div
                      title={`Verified: ${d.verified}`}
                      style={{ height: `${Math.max(4, (d.verified / maxDayVal) * 100)}%` }}
                      className="w-3 bg-emerald-500 rounded-t"
                    />
                    <div
                      title={`Blocked: ${d.blocked}`}
                      style={{ height: `${Math.max(4, (d.blocked / maxDayVal) * 100)}%` }}
                      className="w-3 bg-rose-500/90 rounded-t"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">{d.day.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bot className="w-4 h-4 text-rose-400" />
            <h3 className="font-semibold text-white text-sm">Fake Click Block Breakdown</h3>
          </div>
          {blockBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500">No bots or fake clicks blocked yet.</p>
          ) : (
            <div className="space-y-3">
              {blockBreakdown.map((b) => (
                <div key={b.status} className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-300">{b.status}</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-semibold">
                    {b.count}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-800">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Device Split
            </h4>
            <div className="flex flex-wrap gap-2">
              {devices.map((dev) => (
                <span
                  key={dev.device_type}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-200"
                >
                  {dev.device_type}: <b>{dev.cnt}</b>
                </span>
              ))}
              {devices.length === 0 && <span className="text-xs text-slate-500">No data yet</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Campaign Attribution */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <h3 className="font-semibold text-white text-sm mb-3">Meta Campaign Attribution (utm_campaign)</h3>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-4">Campaign</th>
              <th className="py-2 px-3">Views</th>
              <th className="py-2 px-3">Verified Clicks</th>
              <th className="py-2 px-3">TG Joins</th>
              <th className="py-2 pl-3">Blocked Bots</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {campaigns.map((c) => (
              <tr key={c.campaign} className="text-slate-200">
                <td className="py-2.5 pr-4 font-medium">{c.campaign}</td>
                <td className="py-2.5 px-3">{c.views}</td>
                <td className="py-2.5 px-3 text-emerald-400 font-semibold">{c.verified}</td>
                <td className="py-2.5 px-3 text-cyan-400 font-semibold">{c.joined}</td>
                <td className="py-2.5 pl-3 text-rose-400">{c.blocked}</td>
              </tr>
            ))}
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-center text-slate-500">
                  No campaign traffic yet. Pass ?utm_campaign=your_ad_name in Meta Ads URL!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, sub, accent }) {
  const ring = {
    sky: 'border-sky-500/20',
    emerald: 'border-emerald-500/20',
    cyan: 'border-cyan-500/20',
    rose: 'border-rose-500/20',
  }[accent];

  return (
    <div className={`bg-slate-900/75 border ${ring} rounded-2xl p-4`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-extrabold text-white">{value}</div>
      <div className="text-xs text-slate-400 mt-1">{sub}</div>
    </div>
  );
}
