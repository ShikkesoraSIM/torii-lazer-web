import React, { useMemo, useState } from 'react';
import type { AdminTelemetryUx } from '../../../utils/api/admin';
import {
  FunnelBars,
  HorizontalBarList,
  KpiCard,
  SectionCard,
  TierBadge,
  downloadCsv,
} from './TelemetryPrimitives';

const RULESET_LABELS: Record<string, string> = {
  osu: 'torii (Standard)',
  taiko: 'torii drums',
  fruits: 'torii fruits',
  mania: 'torii keys',
};

const MOD_COLUMN_LABELS: Record<string, string> = {
  difficultyreduction: 'Difficulty Reduction',
  difficultyincrease: 'Difficulty Increase',
  automation: 'Automation',
  conversion: 'Conversion',
  fun: 'Fun',
};

export const SongSelectUxTab: React.FC<{ ux: AdminTelemetryUx | null }> = ({ ux }) => {
  const [tierFilter, setTierFilter] = useState<'all' | 'cut_candidate' | 'never_used' | 'core'>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');

  const denom = ux?.denominators;
  const ss = ux?.song_select;

  const filteredCutList = useMemo(() => {
    if (!ss) return [];
    return ss.cut_candidates.filter((c) => {
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (groupFilter !== 'all' && c.group !== groupFilter) return false;
      return true;
    });
  }, [ss, tierFilter, groupFilter]);

  if (!ux || !denom || !ss) {
    return <div className="text-sm text-white/60 py-8 text-center">Loading Song Select UX telemetry...</div>;
  }

  const starControls = ss.controls.filter((c) => c.group === 'star_slider');
  const filterSearchCollections = ss.controls.filter((c) => c.group === 'filters' || c.group === 'search' || c.group === 'collections');
  const leftPanelControls = ss.controls.filter((c) => c.group === 'left_panel');
  const footerControls = ss.controls.filter((c) => c.group === 'footer');

  const exportSongSelectCsv = () => {
    downloadCsv(
      `torii-song-select-ux-${ux.window_days}d.csv`,
      ['Event Key', 'Control Label', 'Group', 'Tier', 'Unique Installs', '% of Song Select Users', 'Sessions', 'Total Clicks', 'Clicks/User'],
      ss.cut_candidates.map((c) => [
        c.event_key,
        c.label,
        c.group,
        c.tier,
        c.unique_installs,
        c.pct_of_ss,
        c.sessions_count,
        c.total_count,
        c.clicks_per_user,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {denom.active_installs < 15 && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>
            {denom.active_installs === 0
              ? 'Waiting for Torii 2026.1202.3+ clients to report UX telemetry. Counters will populate automatically as players update.'
              : `Small sample size (${denom.active_installs} installs so far). Treat adoption percentages as directional until 15+ installs update to 2026.1202.3+.`}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Song Select Users"
          value={denom.song_select_installs.toLocaleString()}
          sub={`${ss.modern_vs_classic.modern_enters.toLocaleString()} modern / ${ss.modern_vs_classic.classic_enters.toLocaleString()} classic enters`}
          tone="cyan"
        />
        <KpiCard
          label="Star Slider Users"
          value={`${(starControls.find((c) => c.event_key === 'ss.star_slider.interact')?.pct_of_ss ?? 0).toFixed(1)}%`}
          sub={`${starControls.find((c) => c.event_key === 'ss.star_slider.interact')?.unique_installs ?? 0} installs touched rainbow bar`}
          tone="purple"
        />
        <KpiCard
          label="Cut Candidates (<5%)"
          value={ss.cut_candidates.filter((c) => c.tier === 'cut_candidate' || c.tier === 'never_used').length}
          sub={`of ${ss.cut_candidates.length} tracked controls`}
          tone="amber"
        />
        <KpiCard
          label="Core Controls (>=25%)"
          value={ss.cut_candidates.filter((c) => c.tier === 'core').length}
          sub="High-value controls to keep"
          tone="emerald"
        />
      </div>

      {/* Rework Cut Advisor */}
      <SectionCard
        title="Song Select Rework Advisor (Least-Used to Most-Used)"
        subtitle="Sorted by unique-install adoption % among Song Select visitors. Use this table to decide which controls to cut or tuck away."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="text-xs rounded-lg bg-black/30 border border-white/15 px-2.5 py-1.5 text-white/90"
            >
              <option value="all">All groups</option>
              <option value="star_slider">Rainbow Star Slider</option>
              <option value="filters">Filters</option>
              <option value="search">Search</option>
              <option value="collections">Collections</option>
              <option value="left_panel">Left Panel & Leaderboard</option>
              <option value="footer">Footer & Hotkeys</option>
            </select>
            <div className="inline-flex rounded-lg bg-black/30 border border-white/10 p-0.5 text-xs">
              {(['all', 'never_used', 'cut_candidate', 'core'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTierFilter(t)}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    tierFilter === t ? 'bg-torii/20 text-torii font-semibold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'never_used' ? 'Never (0%)' : t === 'cut_candidate' ? 'Cut (<5%)' : 'Core (>=25%)'}
                </button>
              ))}
            </div>
            <button
              onClick={exportSongSelectCsv}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/85 font-medium"
            >
              Export CSV
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/10 text-white/55">
                <th className="py-2 pr-3">Control</th>
                <th className="py-2 px-2">Group</th>
                <th className="py-2 px-2">Tier</th>
                <th className="py-2 px-2 text-right">Unique Users</th>
                <th className="py-2 px-2 text-right">% of SS Users</th>
                <th className="py-2 px-2 text-right">Total Clicks</th>
                <th className="py-2 pl-2 text-right">Clicks / User</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredCutList.map((c) => (
                <tr key={c.event_key} className="hover:bg-white/[0.03]">
                  <td className="py-2 pr-3">
                    <div className="font-medium text-white/90">{c.label}</div>
                    <div className="text-[10px] font-mono text-white/40">{c.event_key}</div>
                  </td>
                  <td className="py-2 px-2 text-white/65 capitalize">{c.group.replace('_', ' ')}</td>
                  <td className="py-2 px-2"><TierBadge tier={c.tier} /></td>
                  <td className="py-2 px-2 text-right tabular-nums text-white/85">{c.unique_installs.toLocaleString()}</td>
                  <td className="py-2 px-2 text-right tabular-nums font-semibold text-white">{c.pct_of_ss.toFixed(1)}%</td>
                  <td className="py-2 px-2 text-right tabular-nums text-white/75">{c.total_count.toLocaleString()}</td>
                  <td className="py-2 pl-2 text-right tabular-nums text-white/65">{c.clicks_per_user.toFixed(2)}</td>
                </tr>
              ))}
              {filteredCutList.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-white/50">No controls match this filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Rainbow Star Slider + Filters/Search/Collections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard
          title="Rainbow Star Difficulty Slider"
          subtitle="How often players drag min/max star bounds or filter below 6* / above 0*"
        >
          <HorizontalBarList
            items={starControls.map((c) => ({
              label: c.label,
              count: c.unique_installs,
              percent: c.pct_of_ss,
              extra: `${c.total_count.toLocaleString()} drags`,
              accent: 'purple',
            }))}
          />
        </SectionCard>

        <SectionCard
          title="Search, Converts & Collections"
          subtitle="Filter bar interactions and advanced search operators"
        >
          <HorizontalBarList
            items={filterSearchCollections.map((c) => ({
              label: c.label,
              count: c.unique_installs,
              percent: c.pct_of_ss,
              extra: `${c.total_count.toLocaleString()}x`,
              accent: 'cyan',
            }))}
          />
        </SectionCard>
      </div>

      {/* Sort Modes + Group Modes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Sort Dropdown Modes Used" subtitle="Which Sort By options players actually select">
          <HorizontalBarList
            emptyText="No sort changes recorded yet."
            items={ss.sort_modes.map((m) => ({
              label: m.slug.replace(/_/g, ' '),
              count: m.unique_installs,
              percent: m.pct,
              extra: `${m.total_count.toLocaleString()}x`,
              accent: 'torii',
            }))}
          />
        </SectionCard>

        <SectionCard title="Group Dropdown Modes Used" subtitle="Which Group By options players actually select">
          <HorizontalBarList
            emptyText="No group changes recorded yet."
            items={ss.group_modes.map((m) => ({
              label: m.slug.replace(/_/g, ' '),
              count: m.unique_installs,
              percent: m.pct,
              extra: `${m.total_count.toLocaleString()}x`,
              accent: 'emerald',
            }))}
          />
        </SectionCard>
      </div>

      {/* Left Panel & Leaderboard + Footer & Options Popover */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Left Panel, Tabs & Leaderboard Scopes" subtitle="Details vs Ranking, scopes, Selected Mods toggle, and Favourites">
          <div className="space-y-4">
            <HorizontalBarList
              items={leftPanelControls.map((c) => ({
                label: c.label,
                count: c.unique_installs,
                percent: c.pct_of_ss,
                extra: `${c.total_count.toLocaleString()}x`,
                accent: 'cyan',
              }))}
            />
            {ss.lb_scopes.length > 0 && (
              <div className="pt-3 border-t border-white/10">
                <div className="text-xs font-semibold text-white/70 mb-2">Leaderboard Scope Switches</div>
                <HorizontalBarList
                  items={ss.lb_scopes.map((m) => ({
                    label: m.slug,
                    count: m.unique_installs,
                    percent: m.pct,
                    extra: `${m.total_count.toLocaleString()}x`,
                    accent: 'amber',
                  }))}
                />
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Footer Buttons & F3 Options Popover" subtitle="Footer buttons + specific actions clicked inside Options">
          <div className="space-y-4">
            <HorizontalBarList
              items={footerControls.map((c) => ({
                label: c.label,
                count: c.unique_installs,
                percent: c.pct_of_ss,
                extra: `${c.total_count.toLocaleString()}x`,
                accent: 'emerald',
              }))}
            />
            <div className="pt-3 border-t border-white/10">
              <div className="text-xs font-semibold text-white/70 mb-2">Options Popover Actions</div>
              <HorizontalBarList
                emptyText="No F3 Options popover clicks yet."
                items={ss.options_items.map((m) => ({
                  label: m.slug.replace(/_/g, ' '),
                  count: m.unique_installs,
                  percent: m.pct,
                  extra: `${m.total_count.toLocaleString()}x`,
                  accent: 'purple',
                }))}
              />
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
};

export const ModsSwipeUxTab: React.FC<{ ux: AdminTelemetryUx | null }> = ({ ux }) => {
  if (!ux) {
    return <div className="text-sm text-white/60 py-8 text-center">Loading Mod Select telemetry...</div>;
  }

  const { mod_select: ms, denominators: denom } = ux;
  const swipeStep = ms.funnel.find((f) => f.step === 'mods.scroll_right');
  const endStep = ms.funnel.find((f) => f.step === 'mods.scroll_right_end');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Mod Select Openers"
          value={denom.mod_select_installs.toLocaleString()}
          sub={`${ms.funnel[0]?.total_count.toLocaleString() ?? 0} total opens`}
          tone="emerald"
        />
        <KpiCard
          label="Swipe Right Rate"
          value={`${(swipeStep?.pct_of_opens ?? 0).toFixed(1)}%`}
          sub={`${denom.mod_swipers.toLocaleString()} users scrolled right`}
          tone="cyan"
        />
        <KpiCard
          label="Reached Far Right"
          value={`${(endStep?.pct_of_opens ?? 0).toFixed(1)}%`}
          sub={`${endStep?.installs.toLocaleString() ?? 0} users (>80% width)`}
          tone="purple"
        />
        <KpiCard
          label="Top Post-Swipe Mod"
          value={ms.after_scroll_mods[0]?.slug.toUpperCase() || '-'}
          sub={
            ms.after_scroll_mods[0]
              ? `${ms.after_scroll_mods[0].pct.toFixed(1)}% of swipers (${ms.after_scroll_mods[0].total_count}x)`
              : 'No post-swipe selections yet'
          }
          tone="amber"
        />
      </div>

      {/* Horizontal Swipe Funnel */}
      <SectionCard
        title="Horizontal Swipe / Scroll Funnel in Mod Select"
        subtitle="Answers how many players scroll right to view Conversion / Fun columns beyond the default screen"
      >
        <FunnelBars
          accent="cyan"
          steps={ms.funnel.map((f, idx) => ({
            label: f.label,
            installs: f.installs,
            total_count: f.total_count,
            pct: f.pct_of_opens,
            sub: idx > 0 ? `${f.pct_of_prev.toFixed(0)}% of prev` : undefined,
          }))}
        />
      </SectionCard>

      {/* Top Mods + Mods Picked After Swiping Right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard
          title="Most Used Mods Overall"
          subtitle="Ranked by unique installs toggling each mod ON (percentage of Mod Select openers)"
          action={
            <button
              onClick={() =>
                downloadCsv(
                  `torii-mods-usage-${ux.window_days}d.csv`,
                  ['Mod', 'Unique Installs', '% of Openers', 'Total Toggles ON', 'Avg/User'],
                  ms.top_mods.map((m) => [m.slug.toUpperCase(), m.unique_installs, m.pct, m.total_count, m.clicks_per_user])
                )
              }
              className="text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white/85"
            >
              Export CSV
            </button>
          }
        >
          <HorizontalBarList
            maxItems={25}
            emptyText="No mod toggles recorded yet."
            items={ms.top_mods.map((m) => ({
              label: m.slug.toUpperCase(),
              count: m.unique_installs,
              percent: m.pct,
              extra: `${m.total_count.toLocaleString()}x`,
              accent: 'emerald',
            }))}
          />
        </SectionCard>

        <SectionCard
          title="Mods Picked AFTER Swiping Right"
          subtitle="Exactly which mods players select after scrolling horizontally (percentage of swipers)"
          action={
            <button
              onClick={() =>
                downloadCsv(
                  `torii-mods-after-scroll-${ux.window_days}d.csv`,
                  ['Mod', 'Unique Swipers', '% of Swipers', '% of All Openers', 'Total Picks'],
                  ms.after_scroll_mods.map((m) => [
                    m.slug.toUpperCase(),
                    m.unique_installs,
                    m.pct,
                    m.pct_of_opens ?? 0,
                    m.total_count,
                  ])
                )
              }
              className="text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white/85"
            >
              Export CSV
            </button>
          }
        >
          <HorizontalBarList
            maxItems={25}
            emptyText="No post-swipe mod picks recorded yet."
            items={ms.after_scroll_mods.map((m) => ({
              label: m.slug.toUpperCase(),
              sublabel: `${(m.pct_of_opens ?? 0).toFixed(1)}% of all openers`,
              count: m.unique_installs,
              percent: m.pct,
              extra: `${m.total_count.toLocaleString()}x`,
              accent: 'amber',
            }))}
          />
        </SectionCard>
      </div>

      {/* Columns & Mod Select Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Mod Category Columns Used" subtitle="Share of Mod Select openers activating at least one mod per column">
          <HorizontalBarList
            emptyText="No column toggles yet."
            items={ms.columns.map((c) => ({
              label: MOD_COLUMN_LABELS[c.slug] || c.slug,
              count: c.unique_installs,
              percent: c.pct,
              extra: `${c.total_count.toLocaleString()}x`,
              accent: 'purple',
            }))}
          />
        </SectionCard>

        <SectionCard title="Mod Overlay Tools (Presets, Search, Customizer)" subtitle="Interaction rate among Mod Select openers">
          <HorizontalBarList
            items={ms.controls.map((c) => ({
              label: c.label,
              count: c.unique_installs,
              percent: c.pct_of_opens,
              extra: `${c.total_count.toLocaleString()}x`,
              accent: 'cyan',
            }))}
          />
        </SectionCard>
      </div>
    </div>
  );
};

export const ToolbarStoreUxTab: React.FC<{ ux: AdminTelemetryUx | null }> = ({ ux }) => {
  if (!ux) {
    return <div className="text-sm text-white/60 py-8 text-center">Loading Toolbar & Store telemetry...</div>;
  }

  const { toolbar, store, denominators: denom } = ux;
  const maxTbClicks = Math.max(1, ...toolbar.buttons.map((b) => b.total_count));

  return (
    <div className="space-y-5">
      {/* Visual Mini-Toolbar Heatmap */}
      <SectionCard
        title="In-Game Toolbar Heatmap (Left-to-Right Order)"
        subtitle={`Shows every toolbar icon with unique-user reach (% of ${denom.active_installs.toLocaleString()} installs) and total clicks.`}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {toolbar.buttons.map((btn) => {
            const intensity = Math.min(1, btn.total_count / maxTbClicks);
            const isStore = btn.event_key === 'toolbar.cosmetic_store';
            return (
              <div
                key={btn.event_key}
                className={`rounded-lg p-3 border transition-colors ${
                  isStore ? 'border-amber-400/45 bg-amber-500/10' : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-white truncate">{btn.label}</span>
                  <span className="text-[11px] font-bold text-torii tabular-nums">{btn.pct_of_active.toFixed(1)}%</span>
                </div>
                <div className="text-[11px] text-white/60 mt-1 tabular-nums">
                  {btn.unique_installs.toLocaleString()} users · {btn.total_count.toLocaleString()} clicks
                </div>
                <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${isStore ? 'bg-amber-400' : 'bg-torii'}`}
                    style={{ width: `${Math.max(btn.total_count > 0 ? 6 : 0, intensity * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* Cosmetic Store Conversion Funnel + Store Tabs & Rulesets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard
          title="Cosmetic Store Conversion Funnel"
          subtitle={`From toolbar click to item preview and purchase · Redeem Code clicks: ${store.redeem_clicks.total_count.toLocaleString()} (${store.redeem_clicks.installs} users)`}
        >
          <FunnelBars
            accent="amber"
            steps={store.funnel.map((f) => ({
              label: f.label,
              installs: f.installs,
              total_count: f.total_count,
              pct: f.pct_of_active,
            }))}
          />
          {store.tabs.length > 0 && (
            <div className="mt-4 pt-3 border-t border-white/10">
              <div className="text-xs font-semibold text-white/70 mb-2">Store Tabs Visited</div>
              <HorizontalBarList
                items={store.tabs.map((t) => ({
                  label: t.slug,
                  count: t.unique_installs,
                  percent: t.pct,
                  extra: `${t.total_count.toLocaleString()}x`,
                  accent: 'purple',
                }))}
              />
            </div>
          )}
        </SectionCard>

        <SectionCard title="Toolbar Ruleset Switcher" subtitle="Which game modes players switch to from the top bar">
          <HorizontalBarList
            emptyText="No ruleset switches recorded yet."
            items={toolbar.rulesets.map((r) => ({
              label: RULESET_LABELS[r.slug] || r.slug,
              count: r.unique_installs,
              percent: r.pct,
              extra: `${r.total_count.toLocaleString()}x`,
              accent: 'cyan',
            }))}
          />
        </SectionCard>
      </div>
    </div>
  );
};
