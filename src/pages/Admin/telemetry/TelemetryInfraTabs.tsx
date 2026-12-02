import React, { useMemo, useState } from 'react';
import type {
  AdminTelemetryHiccups,
  AdminTelemetryServer,
  AdminTelemetrySettings,
  AdminTelemetryUx,
} from '../../../utils/api/admin';
import {
  HorizontalBarList,
  KpiCard,
  MiniBarSparkline,
  SectionCard,
  downloadCsv,
} from './TelemetryPrimitives';

export const SettingsHardwareTab: React.FC<{ settings: AdminTelemetrySettings | null }> = ({ settings }) => {
  const [boolSearch, setBoolSearch] = useState('');

  const sortedBooleans = useMemo(() => {
    if (!settings) return [];
    const q = boolSearch.trim().toLowerCase();
    return Object.entries(settings.booleans)
      .filter(([k]) => !q || k.toLowerCase().includes(q))
      .sort((a, b) => b[1].percent - a[1].percent || a[0].localeCompare(b[0]));
  }, [settings, boolSearch]);

  if (!settings) {
    return <div className="text-sm text-white/60 py-8 text-center">Loading client settings telemetry...</div>;
  }

  const numerics = settings.numerics || {};

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Settings Snapshots" value={settings.total_installs.toLocaleString()} sub={`Window: ${settings.window_days}d`} tone="blue" />
        <KpiCard label="Top UI Theme" value={settings.by_ui_theme[0]?.value || '-'} sub={`${settings.by_ui_theme[0]?.percent ?? 0}% of installs`} tone="purple" />
        <KpiCard label="Top Renderer" value={settings.by_renderer[0]?.value || '-'} sub={`${settings.by_renderer[0]?.percent ?? 0}% of installs`} tone="cyan" />
        <KpiCard label="Top Audio Mode" value={settings.by_audio_mode[0]?.value || '-'} sub={`${settings.by_audio_mode[0]?.percent ?? 0}% of installs`} tone="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SectionCard title="Stream Split" subtitle="Stable vs Nova installs">
          <HorizontalBarList items={settings.by_stream.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'torii' }))} />
        </SectionCard>
        <SectionCard title="UI Theme" subtitle="Active client theme">
          <HorizontalBarList items={settings.by_ui_theme.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'purple' }))} />
        </SectionCard>
        <SectionCard title="Audio Mode" subtitle="LowLatency WASAPI vs Legacy">
          <HorizontalBarList items={settings.by_audio_mode.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'emerald' }))} />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SectionCard title="Renderer" subtitle="Active graphics backend">
          <HorizontalBarList items={settings.by_renderer.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'cyan' }))} />
        </SectionCard>
        <SectionCard title="Platform / OS" subtitle="Desktop & mobile breakdown">
          <HorizontalBarList items={settings.by_platform.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'amber' }))} />
        </SectionCard>
        <SectionCard title="App Versions" subtitle="Release adoption curve">
          <HorizontalBarList maxItems={10} items={settings.by_version.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'torii' }))} />
        </SectionCard>
      </div>

      {Object.keys(numerics).length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Object.entries(numerics).map(([k, list]) => (
            <SectionCard key={k} title={k.replace(/_/g, ' ')} subtitle="Distribution across reporting installs">
              <HorizontalBarList items={list.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'purple' }))} />
            </SectionCard>
          ))}
        </div>
      )}

      {Object.keys(settings.enums).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(settings.enums).map(([k, list]) => (
            <SectionCard key={k} title={k.replace(/_/g, ' ')}>
              <HorizontalBarList maxItems={8} items={list.map((x) => ({ label: x.value, count: x.count, percent: x.percent, accent: 'cyan' }))} />
            </SectionCard>
          ))}
        </div>
      )}

      <SectionCard
        title="Boolean Settings Adoption"
        subtitle="Percentage of installs with each toggle enabled"
        action={
          <input
            type="text"
            value={boolSearch}
            onChange={(e) => setBoolSearch(e.target.value)}
            placeholder="Filter settings..."
            className="text-xs rounded-lg bg-black/30 border border-white/15 px-2.5 py-1.5 text-white placeholder-white/40 w-48"
          />
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5">
          {sortedBooleans.map(([key, stat]) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-white/85 font-mono text-[11px]">{key}</span>
                <span className="tabular-nums text-white/75">
                  {stat.enabled}/{stat.total} <strong className="text-white ml-1">{stat.percent.toFixed(1)}%</strong>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-400" style={{ width: `${Math.min(100, stat.percent)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
};

export const HiccupsPerfTab: React.FC<{ hiccups: AdminTelemetryHiccups | null }> = ({ hiccups }) => {
  if (!hiccups) {
    return <div className="text-sm text-white/60 py-8 text-center">Loading hiccup & frame stall telemetry...</div>;
  }

  const s = hiccups.summary;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard label="Total Hiccups" value={s.total_reports.toLocaleString()} sub={`${s.unique_devices} unique devices`} tone="rose" />
        <KpiCard label="Median (p50)" value={`${s.p50_ms} ms`} sub={`Avg: ${s.avg_ms} ms`} tone="amber" />
        <KpiCard label="p95 Stall" value={`${s.p95_ms} ms`} sub="95th percentile spike" tone="rose" />
        <KpiCard label="Worst Spike" value={`${s.max_ms} ms`} sub={`Window: ${hiccups.window_days}d`} tone="purple" />
        <KpiCard label="Gen2 GC Related" value={`${s.gen2_gc_pct.toFixed(1)}%`} sub="Spikes with Gen2 GC > 0" tone="cyan" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Stall Severity Distribution" subtitle="Frame time buckets">
          <HorizontalBarList
            items={hiccups.severity_buckets.map((b, i) => ({
              label: b.label,
              count: b.count,
              percent: b.percent,
              accent: i >= 2 ? 'rose' : i === 1 ? 'amber' : 'cyan',
            }))}
          />
        </SectionCard>

        <SectionCard title="Top Likely Causes" subtitle="Client-diagnosed root causes">
          <HorizontalBarList
            maxItems={10}
            items={hiccups.by_cause.map((c) => ({
              label: c.value,
              count: c.count,
              percent: c.percent,
              extra: `avg ${c.avg_ms}ms · ${c.devices} dev`,
              accent: 'rose',
            }))}
          />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SectionCard title="By Screen" subtitle="Where frame stalls occur">
          <HorizontalBarList
            maxItems={10}
            items={hiccups.by_screen.map((c) => ({
              label: c.value,
              count: c.count,
              percent: c.percent,
              extra: `avg ${c.avg_ms}ms`,
              accent: 'amber',
            }))}
          />
        </SectionCard>

        <SectionCard title="By Client Version" subtitle="Spot regressions by release">
          <HorizontalBarList
            maxItems={10}
            items={hiccups.by_version.map((c) => ({
              label: c.value,
              count: c.count,
              percent: c.percent,
              extra: `pMax ${c.max_ms}ms`,
              accent: 'purple',
            }))}
          />
        </SectionCard>

        <SectionCard title="By Platform" subtitle="OS breakdown">
          <HorizontalBarList
            items={hiccups.by_platform.map((c) => ({
              label: c.value,
              count: c.count,
              percent: c.percent,
              extra: `${c.devices} dev`,
              accent: 'cyan',
            }))}
          />
        </SectionCard>
      </div>

      <SectionCard title="Worst Recent Stalls" subtitle="Sanitized frame spikes (no user IDs or personal data)">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/10 text-white/55">
                <th className="py-2 pr-3">Frame ms</th>
                <th className="py-2 px-2">Likely Cause</th>
                <th className="py-2 px-2">Screen</th>
                <th className="py-2 px-2">Version</th>
                <th className="py-2 px-2">Platform</th>
                <th className="py-2 px-2 text-right">Gen2 GC</th>
                <th className="py-2 pl-2 text-right">RAM MB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {hiccups.recent_worst.map((r, i) => (
                <tr key={i} className="hover:bg-white/[0.03]">
                  <td className="py-2 pr-3 font-bold text-rose-300 tabular-nums">{r.frame_ms} ms</td>
                  <td className="py-2 px-2 text-white/90">{r.likely_cause}</td>
                  <td className="py-2 px-2 text-white/70 font-mono text-[11px]">{r.screen}</td>
                  <td className="py-2 px-2 text-white/70 font-mono text-[11px]">{r.version}</td>
                  <td className="py-2 px-2 text-white/65">{r.platform}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-white/70">{r.gen2_delta}</td>
                  <td className="py-2 pl-2 text-right tabular-nums text-white/65">{r.memory_mb}</td>
                </tr>
              ))}
              {hiccups.recent_worst.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-white/50">No hiccup reports in this window.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export const ServerHttpTab: React.FC<{ server: AdminTelemetryServer | null }> = ({ server }) => {
  if (!server) {
    return <div className="text-sm text-white/60 py-8 text-center">Loading live server HTTP telemetry...</div>;
  }

  const t = server.totals;
  const sc = t.status_classes;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard label={`Requests (${server.window_minutes}m)`} value={t.requests.toLocaleString()} sub={`${t.rps_avg} req/s avg`} tone="blue" />
        <KpiCard label="p50 Latency" value={t.p50_ms != null ? `${t.p50_ms} ms` : '-'} sub={`Avg: ${t.avg_ms} ms`} tone="emerald" />
        <KpiCard label="p95 Latency" value={t.p95_ms != null ? `${t.p95_ms} ms` : '-'} sub="95th percentile" tone="cyan" />
        <KpiCard label="p99 Latency" value={t.p99_ms != null ? `${t.p99_ms} ms` : '-'} sub="Tail latency" tone="amber" />
        <KpiCard label="5xx Error Rate" value={`${t.error_5xx_rate_pct.toFixed(2)}%`} sub={`${sc['5xx'].toLocaleString()} 5xx · ${sc['429'].toLocaleString()} 429`} tone={t.error_5xx_rate_pct > 1 ? 'rose' : 'emerald'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Requests per Minute" subtitle={`Last ${server.window_minutes} minutes (UTC)`}>
          <MiniBarSparkline
            color="#38bdf8"
            points={server.series.map((s) => ({
              label: s.label,
              value: s.total,
              detail: `${s.rps} rps, ${s.err_5xx} 5xx`,
            }))}
          />
        </SectionCard>

        <SectionCard title="p95 Latency per Minute (ms)" subtitle={`Last ${server.window_minutes} minutes (UTC)`}>
          <MiniBarSparkline
            color="#a855f7"
            unit=" ms"
            points={server.series.map((s) => ({
              label: s.label,
              value: s.p95_ms ?? 0,
              detail: `p50=${s.p50_ms ?? 0}ms, p99=${s.p99_ms ?? 0}ms`,
            }))}
          />
        </SectionCard>
      </div>

      <SectionCard title="HTTP Status Classes" subtitle="Breakdown across all API workers">
        <HorizontalBarList
          items={[
            { label: '2xx Success', count: sc['2xx'], percent: t.requests ? (sc['2xx'] * 100) / t.requests : 0, accent: 'emerald' },
            { label: '3xx Redirect', count: sc['3xx'], percent: t.requests ? (sc['3xx'] * 100) / t.requests : 0, accent: 'cyan' },
            { label: '4xx Client Error', count: sc['4xx'], percent: t.requests ? (sc['4xx'] * 100) / t.requests : 0, accent: 'amber' },
            { label: '429 Rate Limited', count: sc['429'], percent: t.requests ? (sc['429'] * 100) / t.requests : 0, accent: 'purple' },
            { label: '5xx Server Error', count: sc['5xx'], percent: t.requests ? (sc['5xx'] * 100) / t.requests : 0, accent: 'rose' },
          ]}
        />
      </SectionCard>

      <SectionCard title="Top Slow & Erroring Routes (Rolling 1h)" subtitle="Sanitized route templates from Redis error ring buffer">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/10 text-white/55">
                <th className="py-2 pr-3">Route</th>
                <th className="py-2 px-2">Component</th>
                <th className="py-2 px-2">Code</th>
                <th className="py-2 px-2 text-right">Status</th>
                <th className="py-2 px-2 text-right">Count</th>
                <th className="py-2 pl-2 text-right">Max ms</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {server.top_error_routes.map((e, i) => (
                <tr key={`${e.route}-${e.code}-${i}`} className="hover:bg-white/[0.03]">
                  <td className="py-2 pr-3 font-mono text-[11px] text-white/90">{e.route}</td>
                  <td className="py-2 px-2 text-white/65">{e.component}</td>
                  <td className="py-2 px-2 font-mono text-[11px] text-amber-300">{e.code}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-white/80">{e.status}</td>
                  <td className="py-2 px-2 text-right tabular-nums font-bold text-white">{e.count.toLocaleString()}</td>
                  <td className="py-2 pl-2 text-right tabular-nums text-rose-300">{e.max_ms} ms</td>
                </tr>
              ))}
              {server.top_error_routes.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-emerald-300/80">No errors or slow requests (&gt;2.5s) in the last hour.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export const RawEventExplorerTab: React.FC<{ ux: AdminTelemetryUx | null }> = ({ ux }) => {
  const [search, setSearch] = useState('');
  const [prefix, setPrefix] = useState('all');
  const [sortBy, setSortBy] = useState<'unique_installs' | 'total_count' | 'clicks_per_user'>('unique_installs');

  const rows = useMemo(() => {
    if (!ux) return [];
    const q = search.trim().toLowerCase();
    return [...ux.raw_events]
      .filter((r) => {
        if (prefix !== 'all' && !r.event_key.startsWith(prefix)) return false;
        if (q && !r.event_key.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b[sortBy] - a[sortBy] || a.event_key.localeCompare(b.event_key));
  }, [ux, search, prefix, sortBy]);

  if (!ux) {
    return <div className="text-sm text-white/60 py-8 text-center">Loading raw UX event explorer...</div>;
  }

  return (
    <SectionCard
      title="Raw UX Event Explorer"
      subtitle={`${rows.length} event keys shown (out of ${ux.raw_events.length} observed)`}
      action={
        <button
          onClick={() =>
            downloadCsv(
              `torii-ux-raw-events-${ux.window_days}d.csv`,
              ['Event Key', 'Unique Installs', '% Active', 'Sessions', 'Total Clicks', 'Clicks/User', 'Last Seen'],
              rows.map((r) => [r.event_key, r.unique_installs, r.pct_of_active, r.sessions_count, r.total_count, r.clicks_per_user, r.last_seen_at || ''])
            )
          }
          className="text-xs px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/85 font-medium"
        >
          Export CSV
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search event_key (e.g. star_slider, after_scroll, store)..."
          className="text-xs rounded-lg bg-black/30 border border-white/15 px-3 py-1.5 text-white placeholder-white/40 flex-1 min-w-[200px]"
        />
        <div className="inline-flex rounded-lg bg-black/30 border border-white/10 p-0.5 text-xs">
          {['all', 'ss.', 'mods.', 'toolbar.', 'store.', 'session.'].map((p) => (
            <button
              key={p}
              onClick={() => setPrefix(p)}
              className={`px-2.5 py-1 rounded-md font-mono transition-colors ${
                prefix === p ? 'bg-torii/20 text-torii font-semibold' : 'text-white/60 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'unique_installs' | 'total_count' | 'clicks_per_user')}
          className="text-xs rounded-lg bg-black/30 border border-white/15 px-2.5 py-1.5 text-white/90"
        >
          <option value="unique_installs">Sort: Unique Installs</option>
          <option value="total_count">Sort: Total Clicks</option>
          <option value="clicks_per_user">Sort: Clicks / User</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-white/10 text-white/55">
              <th className="py-2 pr-3">Event Key</th>
              <th className="py-2 px-2 text-right">Unique Installs</th>
              <th className="py-2 px-2 text-right">% Active</th>
              <th className="py-2 px-2 text-right">Sessions</th>
              <th className="py-2 px-2 text-right">Total Clicks</th>
              <th className="py-2 px-2 text-right">Clicks / User</th>
              <th className="py-2 pl-2 text-right">Last Seen (UTC)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.map((r) => (
              <tr key={r.event_key} className="hover:bg-white/[0.03]">
                <td className="py-2 pr-3 font-mono text-[11px] text-white/90">{r.event_key}</td>
                <td className="py-2 px-2 text-right tabular-nums text-white/85">{r.unique_installs.toLocaleString()}</td>
                <td className="py-2 px-2 text-right tabular-nums font-semibold text-white">{r.pct_of_active.toFixed(1)}%</td>
                <td className="py-2 px-2 text-right tabular-nums text-white/70">{r.sessions_count.toLocaleString()}</td>
                <td className="py-2 px-2 text-right tabular-nums text-white/85">{r.total_count.toLocaleString()}</td>
                <td className="py-2 px-2 text-right tabular-nums text-white/65">{r.clicks_per_user.toFixed(2)}</td>
                <td className="py-2 pl-2 text-right font-mono text-[10px] text-white/50">
                  {r.last_seen_at ? r.last_seen_at.replace('T', ' ').slice(0, 19) : '-'}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-white/50">No matching events yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
};
