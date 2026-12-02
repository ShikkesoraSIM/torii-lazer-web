import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  adminAPI,
  type AdminTelemetryHiccups,
  type AdminTelemetryOverview,
  type AdminTelemetryServer,
  type AdminTelemetrySettings,
  type AdminTelemetryUx,
} from '../../utils/api/admin';
import {
  HorizontalBarList,
  KpiCard,
  MiniBarSparkline,
  SectionCard,
  downloadJson,
} from './telemetry/TelemetryPrimitives';
import {
  ModsSwipeUxTab,
  SongSelectUxTab,
  ToolbarStoreUxTab,
} from './telemetry/TelemetryUxTabs';
import {
  HiccupsPerfTab,
  RawEventExplorerTab,
  ServerHttpTab,
  SettingsHardwareTab,
} from './telemetry/TelemetryInfraTabs';

type TelemetrySubTab =
  | 'overview'
  | 'song-select'
  | 'mods-swipes'
  | 'toolbar-store'
  | 'settings'
  | 'hiccups'
  | 'server'
  | 'raw';

const SUB_TABS: Array<{ id: TelemetrySubTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'song-select', label: 'Song Select UX' },
  { id: 'mods-swipes', label: 'Mods & Swipes' },
  { id: 'toolbar-store', label: 'Toolbar & Store' },
  { id: 'settings', label: 'Client Settings' },
  { id: 'hiccups', label: 'Hiccups & Perf' },
  { id: 'server', label: 'Server & HTTP' },
  { id: 'raw', label: 'Raw Explorer' },
];

const AdminTelemetry: React.FC = () => {
  const [subTab, setSubTab] = useState<TelemetrySubTab>('overview');
  const [days, setDays] = useState<number>(30);
  const [stream, setStream] = useState<string>('');
  const [serverMinutes, setServerMinutes] = useState<number>(60);

  const [overview, setOverview] = useState<AdminTelemetryOverview | null>(null);
  const [ux, setUx] = useState<AdminTelemetryUx | null>(null);
  const [settings, setSettings] = useState<AdminTelemetrySettings | null>(null);
  const [hiccups, setHiccups] = useState<AdminTelemetryHiccups | null>(null);
  const [server, setServer] = useState<AdminTelemetryServer | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const reqSeqRef = useRef(0);

  const loadAll = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setErrors([]);

    const streamParam = stream || undefined;
    const hiccupDays = Math.min(days, 90);

    const results = await Promise.allSettled([
      adminAPI.getTelemetryOverview({ days, stream: streamParam }),
      adminAPI.getTelemetryUx({ days, stream: streamParam }),
      adminAPI.getTelemetrySettings({ days, stream: streamParam }),
      adminAPI.getTelemetryHiccups({ days: hiccupDays }),
      adminAPI.getTelemetryServer({ minutes: serverMinutes }),
    ]);

    if (seq !== reqSeqRef.current) return;

    const failedLabels: string[] = [];
    const names = ['Overview', 'UX Events', 'Settings', 'Hiccups', 'Server HTTP'];

    if (results[0].status === 'fulfilled') setOverview(results[0].value);
    else failedLabels.push(names[0]);

    if (results[1].status === 'fulfilled') setUx(results[1].value);
    else failedLabels.push(names[1]);

    if (results[2].status === 'fulfilled') setSettings(results[2].value);
    else failedLabels.push(names[2]);

    if (results[3].status === 'fulfilled') setHiccups(results[3].value);
    else failedLabels.push(names[3]);

    if (results[4].status === 'fulfilled') setServer(results[4].value);
    else failedLabels.push(names[4]);

    if (failedLabels.length > 0) {
      setErrors(failedLabels);
      toast.error(`Some telemetry sections failed to load: ${failedLabels.join(', ')}`);
    }

    setLastUpdated(new Date().toLocaleTimeString());
    setLoading(false);
  }, [days, stream, serverMinutes]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExportAll = () => {
    downloadJson(`torii-telemetry-snapshot-${days}d-${stream || 'all'}.json`, {
      exported_at: new Date().toISOString(),
      filters: { days, stream: stream || 'all', serverMinutes },
      overview,
      ux,
      settings,
      hiccups,
      server,
    });
    toast.success('Exported full telemetry JSON');
  };

  const k = overview?.kpis;

  return (
    <div className="space-y-5">
      {/* Global Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-black/30 border border-white/10 p-0.5 text-xs">
            {[1, 7, 30, 90, 365].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  days === d ? 'bg-torii/20 text-torii font-semibold' : 'text-white/60 hover:text-white'
                }`}
              >
                {d === 1 ? '24h' : `${d}d`}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg bg-black/30 border border-white/10 p-0.5 text-xs">
            {[
              { id: '', label: 'All Streams' },
              { id: 'torii', label: 'Torii (Master)' },
              { id: 'nova', label: 'Torii Nova' },
            ].map((s) => (
              <button
                key={s.id || 'all'}
                onClick={() => setStream(s.id)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  stream === s.id ? 'bg-torii/20 text-torii font-semibold' : 'text-white/60 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {subTab === 'server' && (
            <select
              value={serverMinutes}
              onChange={(e) => setServerMinutes(Number(e.target.value))}
              className="text-xs rounded-lg bg-black/30 border border-white/15 px-2.5 py-1.5 text-white/90"
            >
              <option value={15}>HTTP: Last 15m</option>
              <option value={60}>HTTP: Last 60m</option>
              <option value={120}>HTTP: Last 120m</option>
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          {lastUpdated && <span className="text-[11px] text-white/45 font-mono">Updated {lastUpdated}</span>}
          <button
            onClick={handleExportAll}
            className="text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/85 font-medium"
          >
            Export JSON
          </button>
          <button
            onClick={loadAll}
            disabled={loading}
            className="text-xs px-3 py-1.5 rounded-lg bg-torii/20 hover:bg-torii/30 text-torii border border-torii/30 font-semibold disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between">
          <span>Partial load error in: {errors.join(', ')}</span>
          <button onClick={loadAll} className="underline font-semibold">Retry</button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              subTab === t.id
                ? 'bg-torii/20 text-torii border border-torii/30 font-semibold'
                : 'bg-white/[0.03] text-white/70 border border-transparent hover:bg-white/10 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <KpiCard
              label="Active Players"
              value={k ? k.dau_24h.toLocaleString() : '-'}
              sub={k ? `WAU ${k.wau_7d} · MAU ${k.mau_30d}` : ''}
              tone="emerald"
            />
            <KpiCard
              label="UX Installs"
              value={k ? k.ux_installs.toLocaleString() : '-'}
              sub={k ? `${k.ux_total_events.toLocaleString()} events · ${k.settings_installs} cfg` : ''}
              tone="cyan"
            />
            <KpiCard
              label="Mod Swipe Rate"
              value={k ? `${k.mod_swipe_rate_pct.toFixed(1)}%` : '-'}
              sub={k ? `${k.mod_select_installs} mod openers` : ''}
              tone="purple"
            />
            <KpiCard
              label="Store Click Rate"
              value={k ? `${k.store_click_rate_pct.toFixed(1)}%` : '-'}
              sub="Clicked toolbar store icon"
              tone="amber"
            />
            <KpiCard
              label="API Latency p95"
              value={k?.http_p95_ms != null ? `${k.http_p95_ms} ms` : '-'}
              sub={k ? `${k.http_requests_60m.toLocaleString()} req/60m · ${k.http_error_5xx_pct.toFixed(2)}% 5xx` : ''}
              tone={k && k.http_error_5xx_pct > 1 ? 'rose' : 'blue'}
            />
            <KpiCard
              label="Frame Hiccups"
              value={k ? k.hiccups_count.toLocaleString() : '-'}
              sub={k ? `${k.hiccups_devices} devices · max ${k.hiccups_max_ms}ms` : ''}
              tone="rose"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard
              title="Daily Score Submissions (Last 14 Days)"
              subtitle={k ? `24h: ${k.scores_24h.toLocaleString()} scores · Window (${days}d): ${k.scores_window.toLocaleString()}` : ''}
            >
              <MiniBarSparkline
                color="#22c55e"
                points={(overview?.daily_scores || []).map((d) => ({
                  label: d.date.slice(5),
                  value: d.scores,
                  detail: `${d.players} active players`,
                }))}
              />
            </SectionCard>

            <SectionCard
              title="UX Telemetry Client Rollout"
              subtitle="Client versions actively reporting UX interaction counters (Torii 2026.1202.3+)"
            >
              <HorizontalBarList
                maxItems={8}
                emptyText="Waiting for 2026.1202.3+ clients to check in."
                items={(ux?.versions || []).map((v) => ({
                  label: v.value,
                  count: v.count,
                  percent: v.percent,
                  accent: 'cyan',
                }))}
              />
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard
              title="Top Song Select Cut Candidates"
              subtitle="Lowest-adoption Song Select controls"
              action={
                <button onClick={() => setSubTab('song-select')} className="text-xs text-torii hover:underline">
                  Full report
                </button>
              }
            >
              <HorizontalBarList
                maxItems={6}
                items={(ux?.song_select.cut_candidates || []).slice(0, 6).map((c) => ({
                  label: c.label,
                  count: c.unique_installs,
                  percent: c.pct_of_ss,
                  accent: 'amber',
                }))}
              />
            </SectionCard>

            <SectionCard
              title="Top Mods Picked After Swiping Right"
              subtitle="Most selected off-screen mods"
              action={
                <button onClick={() => setSubTab('mods-swipes')} className="text-xs text-torii hover:underline">
                  Full report
                </button>
              }
            >
              <HorizontalBarList
                maxItems={6}
                emptyText="No post-swipe picks yet."
                items={(ux?.mod_select.after_scroll_mods || []).slice(0, 6).map((m) => ({
                  label: m.slug.toUpperCase(),
                  count: m.unique_installs,
                  percent: m.pct,
                  extra: `${m.total_count}x`,
                  accent: 'purple',
                }))}
              />
            </SectionCard>

            <SectionCard
              title="Top Hiccup Root Causes"
              subtitle={`Active polls: ${k?.polls_active ?? 0} (${k?.polls_responses ?? 0} responses)`}
              action={
                <button onClick={() => setSubTab('hiccups')} className="text-xs text-torii hover:underline">
                  Full report
                </button>
              }
            >
              <HorizontalBarList
                maxItems={6}
                emptyText="No hiccups reported."
                items={(hiccups?.by_cause || []).slice(0, 6).map((c) => ({
                  label: c.value,
                  count: c.count,
                  percent: c.percent,
                  extra: `avg ${c.avg_ms}ms`,
                  accent: 'rose',
                }))}
              />
            </SectionCard>
          </div>
        </div>
      )}

      {subTab === 'song-select' && <SongSelectUxTab ux={ux} />}
      {subTab === 'mods-swipes' && <ModsSwipeUxTab ux={ux} />}
      {subTab === 'toolbar-store' && <ToolbarStoreUxTab ux={ux} />}
      {subTab === 'settings' && <SettingsHardwareTab settings={settings} />}
      {subTab === 'hiccups' && <HiccupsPerfTab hiccups={hiccups} />}
      {subTab === 'server' && <ServerHttpTab server={server} />}
      {subTab === 'raw' && <RawEventExplorerTab ux={ux} />}
    </div>
  );
};

export default AdminTelemetry;
