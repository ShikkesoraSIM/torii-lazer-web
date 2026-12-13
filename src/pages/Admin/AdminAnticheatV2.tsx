import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  adminAPI,
  type AnticheatOtdFilterDetail,
  type AnticheatOtdPlugin,
  type AnticheatOverview,
  type AnticheatProfileRow,
  type AnticheatRawHidTraceResponse,
  type AnticheatUserDossier,
  type OtdCatalogItem,
  type OtdDissectedSample,
} from '../../utils/api/admin';
import { fieldClass, formatDate, severityBadgeClass } from './adminAnticheatShared';

const HOOK_CLASS_LABELS: Record<number, string> = {
  1: 'ntdll inline/syscall hook',
  2: 'ntdll KnownDlls mismatch',
  3: 'Self export hook',
  4: 'Self .text CoW',
  5: 'Native export hijack',
  6: 'CRT slot hijack',
  7: 'Hardware breakpoint',
  8: 'Unbacked/RWX caller',
  9: 'Syscall SSN tamper',
  10: 'KUSER syscall anomaly',
  11: 'Env redirect override',
  12: 'Hook module (Harmony/MonoMod)',
  13: 'File API hook',
  14: 'Client assembly mismatch',
  15: 'Client assembly duplicate',
  16: 'CoreCLR JIT compileMethod hook',
  17: 'Client assembly digest',
};

const pluginStatusBadge = (status: string): string => {
  switch (status) {
    case 'approved':
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35';
    case 'banned':
      return 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/35';
    case 'suspicious':
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35';
    default:
      // Unlisted / non-official hash (not known to OpenTabletDriver's official Plugin Manager)
      return 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/40';
  }
};

const riskTagLabel = (tag: string): string => {
  switch (tag) {
    case 'authguard_trap':
      return 'TRAP';
    case 'authguard_hook':
      return 'NATIVE HOOK';
    case 'authguard_signal':
      return 'AG SIGNAL';
    case 'integrity_tamper':
      return 'TAMPER';
    case 'integrity_warning':
      return 'INTEG WARN';
    case 'otd_banned':
      return 'OTD BANNED';
    case 'otd_suspicious':
      return 'OTD SUSPICIOUS';
    case 'otd_unknown_source':
      return 'CUSTOM OTD FORK';
    case 'otd_unsaved_ram':
      return 'UNSAVED RAM FILTER';
    case 'virtual_hid_driver':
      return 'VIRTUAL HID';
    case 'raw_hid_anomaly':
      return 'RAW HID MAGNET';
    case 'input_remapper':
      return 'INPUT REMAP';
    case 'banned_peer':
      return 'BANNED PEER';
    case 'hw_evasion':
      return 'HW EVASION';
    case 'hw_review':
      return 'HW REVIEW';
    case 'multi_account':
      return 'MULTI-ACC';
    case 'local_replay_missing':
      return 'MISSING LOCAL REPLAY';
    case 'no_replay_spam':
      return 'NO REPLAY SPAM';
    default:
      return tag.toUpperCase();
  }
};

// ---------------------------------------------------------------------------
// 1. Triage & Overview Tab
// ---------------------------------------------------------------------------

export const AdminAnticheatTriageTab: React.FC<{ onOpenDossier: (userId: number) => void }> = ({
  onOpenDossier,
}) => {
  const [overview, setOverview] = useState<AnticheatOverview | null>(null);
  const [items, setItems] = useState<AnticheatProfileRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [backfilling, setBackfilling] = useState(false);

  const [category, setCategory] = useState('all');
  const [risk, setRisk] = useState('flagged');
  const [reviewStatus, setReviewStatus] = useState('unresolved');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, tr] = await Promise.all([
        adminAPI.getAnticheatOverview(),
        adminAPI.getAnticheatTriage({
          category,
          risk,
          review_status: reviewStatus,
          search: search.trim() || undefined,
          limit: 60,
          offset: 0,
        }),
      ]);
      setOverview(ov);
      setItems(tr.items);
      setTotal(tr.total);
    } catch (err) {
      console.error('failed to load anticheat triage', err);
      toast.error('Failed to load anti-cheat triage data');
    } finally {
      setLoading(false);
    }
  }, [category, risk, reviewStatus, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickReview = async (userId: number, status: 'open' | 'reviewed' | 'watching') => {
    try {
      await adminAPI.setAnticheatReview(userId, { review_status: status });
      toast.success(`User #${userId} marked as ${status}`);
      loadData();
    } catch {
      toast.error('Failed to update review state');
    }
  };

  const handleBackfill = async () => {
    setBackfilling(true);
    try {
      const res = await adminAPI.backfillAnticheatProfiles(500);
      toast.success(`Synced ${res.backfilled} active user profile(s) from Redis`);
      loadData();
    } catch {
      toast.error('Failed to sync active profiles');
    } finally {
      setBackfilling(false);
    }
  };

  return (
    <div className="space-y-4">
      {overview && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="bg-card border border-card rounded-xl p-3">
              <div className="text-xs text-gray-500 dark:text-gray-400">Open Triage</div>
              <div className="text-2xl font-bold text-red-500">{overview.open_triage}</div>
              <div className="text-[11px] text-gray-500">
                {overview.by_risk.critical} crit / {overview.by_risk.suspicious} susp
              </div>
            </div>
            <div className="bg-card border border-card rounded-xl p-3">
              <div className="text-xs text-gray-500 dark:text-gray-400">Client Integrity</div>
              <div className="text-2xl font-bold text-amber-500">{overview.integrity_flagged}</div>
              <div className="text-[11px] text-gray-500">
                {overview.authguard_verified} attested
              </div>
            </div>
            <div className="bg-card border border-card rounded-xl p-3">
              <div className="text-xs text-gray-500 dark:text-gray-400">OTD &amp; Peripherals</div>
              <div className="text-2xl font-bold text-sky-500">{overview.otd_users}</div>
              <div className="text-[11px] text-gray-500">
                {overview.otd_flagged} flagged | {overview.raw_hid_scores ?? 0} HID traces
              </div>
            </div>
            <div className="bg-card border border-card rounded-xl p-3">
              <div className="text-xs text-gray-500 dark:text-gray-400">Multi-Account</div>
              <div className="text-2xl font-bold text-purple-500">{overview.multi_account_flagged}</div>
              <div className="text-[11px] text-gray-500">{overview.open_alerts} open alerts</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCategory('no_replay');
                setRisk('all');
                setReviewStatus('all');
              }}
              className="bg-card border border-card hover:border-amber-500/50 rounded-xl p-3 text-left transition-colors"
            >
              <div className="text-xs text-gray-500 dark:text-gray-400">Missing Replays</div>
              <div className="text-2xl font-bold text-orange-500">
                {overview.no_replay_flagged ?? 0}
              </div>
              <div className="text-[11px] text-gray-500">
                {overview.local_missing_flagged ?? 0} missing on PC
              </div>
            </button>
            <div className="bg-card border border-card rounded-xl p-3">
              <div className="text-xs text-gray-500 dark:text-gray-400">Replay Verdicts</div>
              <div className="text-2xl font-bold text-rose-500">{overview.replay_critical}</div>
              <div className="text-[11px] text-gray-500">
                {overview.replay_suspicious} suspicious
              </div>
            </div>
            <div className="bg-card border border-card rounded-xl p-3">
              <div className="text-xs text-gray-500 dark:text-gray-400">Tracked Profiles</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {overview.total_profiles}
              </div>
              <button
                type="button"
                onClick={handleBackfill}
                disabled={backfilling}
                className="mt-1 text-[11px] text-torii hover:underline disabled:opacity-50"
              >
                {backfilling ? 'Syncing...' : 'Sync from Redis'}
              </button>
            </div>
          </div>

          {overview.top_no_replay_users && overview.top_no_replay_users.length > 0 && (
            <div className="bg-card border border-card rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-gray-900 dark:text-white">
                  Top Players With Unsubmitted Replays (30d)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('no_replay');
                    setRisk('all');
                    setReviewStatus('all');
                  }}
                  className="text-[11px] text-torii hover:underline"
                >
                  Filter queue by missing replays
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {overview.top_no_replay_users.map((u) => (
                  <button
                    key={u.user_id}
                    type="button"
                    onClick={() => onOpenDossier(u.user_id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] flex items-center gap-1.5 transition-colors ${
                      u.local_missing_replay_count > 0
                        ? 'bg-red-500/15 text-red-500 border border-red-500/35 hover:bg-red-500/25'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25'
                    }`}
                  >
                    <span className="font-semibold">{u.username}</span>
                    <span className="font-mono opacity-80">({u.no_replay_count} missing)</span>
                    {u.local_missing_replay_count > 0 && (
                      <span className="px-1.5 py-0.2 rounded bg-red-600 text-white text-[9px] font-bold">
                        NOT ON PC: {u.local_missing_replay_count}
                      </span>
                    )}
                    {u.recovered_replay_count > 0 && (
                      <span className="text-emerald-500 font-mono text-[10px]">
                        +{u.recovered_replay_count} synced
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-card border border-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`${fieldClass} px-3 py-1.5 text-xs`}
            >
              <option value="all">All categories</option>
              <option value="integrity">Client integrity / hooks</option>
              <option value="otd">OTD, drivers &amp; Raw HID</option>
              <option value="multi_account">Multi-account / HWID</option>
              <option value="no_replay">Unsubmitted / missing local replays</option>
            </select>

            <select
              value={risk}
              onChange={(e) => setRisk(e.target.value)}
              className={`${fieldClass} px-3 py-1.5 text-xs`}
            >
              <option value="flagged">All flagged (crit/susp/review)</option>
              <option value="critical">Critical only</option>
              <option value="suspicious">Suspicious only</option>
              <option value="review">Review only</option>
              <option value="all">Include clean profiles</option>
            </select>

            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value)}
              className={`${fieldClass} px-3 py-1.5 text-xs`}
            >
              <option value="unresolved">Unreviewed + Watching</option>
              <option value="open">Open only</option>
              <option value="watching">Watching only</option>
              <option value="reviewed">Reviewed</option>
              <option value="all">All review states</option>
            </select>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search username or ID..."
              className={`${fieldClass} px-3 py-1.5 text-xs w-48`}
            />
          </div>

          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1.5 text-xs rounded-lg bg-torii/15 text-torii hover:bg-torii/25 font-medium"
          >
            Refresh ({total})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card text-gray-500 dark:text-gray-400">
                <th className="py-2 pr-3">Player</th>
                <th className="py-2 pr-3">Risk &amp; Signals</th>
                <th className="py-2 pr-3">OTD / Tablet</th>
                <th className="py-2 pr-3">Hardware Peers</th>
                <th className="py-2 pr-3">Last Seen</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/60 dark:divide-gray-700/60">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    Loading triage queue...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    No matching profiles in this view.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.user_id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => onOpenDossier(row.user_id)}
                        className="font-semibold text-gray-900 dark:text-white hover:text-torii text-left"
                      >
                        {row.username}
                      </button>
                      <div className="text-[11px] text-gray-500 flex items-center gap-1.5">
                        <span>#{row.user_id}</span>
                        {row.platform && (
                          <span className="px-1.5 py-0.2 rounded bg-gray-500/10">{row.platform}</span>
                        )}
                        {row.is_restricted && (
                          <span className="text-red-500 font-semibold">RESTRICTED</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${severityBadgeClass(
                            row.risk_level === 'clean' ? 'ok' : row.risk_level,
                          )}`}
                        >
                          {row.risk_level}
                        </span>
                        {row.risk_tags.map((tag) => (
                          <span
                            key={tag}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              tag === 'local_replay_missing' || tag === 'otd_banned'
                                ? 'bg-red-500/15 text-red-500 border border-red-500/35 font-semibold'
                                : 'bg-gray-500/15 text-gray-700 dark:text-gray-200'
                            }`}
                          >
                            {riskTagLabel(tag)}
                          </span>
                        ))}
                        {(row.local_missing_replay_count ?? 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold font-mono">
                            NOT ON PC: {row.local_missing_replay_count}
                          </span>
                        )}
                        {(row.no_replay_count ?? 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-mono">
                            No Replay: {row.no_replay_count}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[240px]">
                      {row.otd_filters.length > 0 && (
                        <div className="truncate text-sky-600 dark:text-sky-400">
                          Filters: {row.otd_filters.join(', ')}
                        </div>
                      )}
                      {row.otd_plugins.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {row.otd_plugins.slice(0, 3).map((pl) => (
                            <span
                              key={pl.key}
                              className={`px-1.5 py-0.2 rounded text-[10px] ${pluginStatusBadge(pl.status)}`}
                            >
                              {pl.name}
                            </span>
                          ))}
                          {row.otd_plugins.length > 3 && (
                            <span className="text-[10px] text-gray-500">
                              +{row.otd_plugins.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                      {row.tablet_model && (
                        <div className="text-[11px] text-gray-500 truncate">
                          {row.tablet_model} {row.tablet_area ? `(${row.tablet_area})` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.banned_peer_ids.length > 0 ? (
                        <span className="text-red-500 font-semibold">
                          {row.banned_peer_ids.length} banned peer(s)
                        </span>
                      ) : row.correlated_user_ids.length > 0 ? (
                        <span className="text-amber-500">
                          {row.correlated_user_ids.length} linked account(s)
                        </span>
                      ) : (
                        <span className="text-gray-400">None</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-gray-500 whitespace-nowrap">
                      {formatDate(row.last_seen_at)}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => onOpenDossier(row.user_id)}
                        className="px-2 py-1 rounded bg-torii/15 text-torii hover:bg-torii/25 font-medium"
                      >
                        Dossier
                      </button>
                      {row.review_status !== 'watching' && (
                        <button
                          type="button"
                          onClick={() => handleQuickReview(row.user_id, 'watching')}
                          className="px-2 py-1 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25"
                        >
                          Watch
                        </button>
                      )}
                      {row.review_status !== 'reviewed' && (
                        <button
                          type="button"
                          onClick={() => handleQuickReview(row.user_id, 'reviewed')}
                          className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25"
                        >
                          Clear
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Client Integrity & Native AuthGuard Tab
// ---------------------------------------------------------------------------

export const AdminAnticheatIntegrityTab: React.FC<{ onOpenDossier: (userId: number) => void }> = ({
  onOpenDossier,
}) => {
  const [onlyFlagged, setOnlyFlagged] = useState(true);
  const [items, setItems] = useState<AnticheatProfileRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminAPI.getAnticheatIntegrity({ only_flagged: onlyFlagged, limit: 80 });
      setItems(data.items);
      setTotal(data.total);
    } catch {
      toast.error('Failed to load integrity telemetry');
    } finally {
      setLoading(false);
    }
  }, [onlyFlagged]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="bg-card border border-card rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            Client Runtime Integrity &amp; Native Attestation
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Tracks runtime hooks, injected modules, CoreCLR JIT tampering, debuggers, and AuthGuard traps.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
            <input
              type="checkbox"
              checked={onlyFlagged}
              onChange={(e) => setOnlyFlagged(e.target.checked)}
            />
            Flagged only ({total})
          </label>
          <button
            type="button"
            onClick={load}
            className="px-3 py-1.5 text-xs rounded-lg bg-torii/15 text-torii hover:bg-torii/25"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-card text-gray-500 dark:text-gray-400">
              <th className="py-2 pr-3">Player</th>
              <th className="py-2 pr-3">AuthGuard Status</th>
              <th className="py-2 pr-3">Native Traps / Hooks</th>
              <th className="py-2 pr-3">Managed Signals</th>
              <th className="py-2 pr-3">Last Seen</th>
              <th className="py-2 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200/60 dark:divide-gray-700/60">
            {loading && items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-gray-500">
                  Loading integrity signals...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-gray-500">
                  No integrity anomalies recorded.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.user_id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => onOpenDossier(row.user_id)}
                      className="font-semibold text-gray-900 dark:text-white hover:text-torii"
                    >
                      {row.username} (#{row.user_id})
                    </button>
                    <div className="text-[11px] text-gray-500">{row.platform || 'unknown OS'}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        row.authguard_trap_flags
                          ? severityBadgeClass('critical')
                          : row.authguard_verified
                            ? severityBadgeClass('ok')
                            : severityBadgeClass('inconclusive')
                      }`}
                    >
                      {row.authguard_trap_flags
                        ? `TRAP 0x${row.authguard_trap_flags.toString(16)}`
                        : row.authguard_verified
                          ? 'Attested'
                          : 'Legacy / Unattested'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    {row.authguard_hook_classes.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.authguard_hook_classes.map((hc) => (
                          <span
                            key={hc}
                            className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-500 text-[10px] font-medium"
                          >
                            {HOOK_CLASS_LABELS[hc] || `Hook #${hc}`}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-400">None</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    {row.integrity_signals.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.integrity_signals.map((sig) => (
                          <span
                            key={sig}
                            className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-medium"
                          >
                            {sig}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-400">Clean</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-gray-500">{formatDate(row.last_seen_at)}</td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDossier(row.user_id)}
                      className="px-2 py-1 rounded bg-torii/15 text-torii hover:bg-torii/25"
                    >
                      Dossier
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const filterSourceBadge = (fd: AnticheatOtdFilterDetail): { label: string; cls: string } => {
  if (fd.source === 'builtin') {
    return {
      label: 'Built-in',
      cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35',
    };
  }
  if (fd.source === 'unknown_source') {
    return {
      label: 'Custom Daemon',
      cls: 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/35',
    };
  }
  if (fd.plugin_status === 'banned') {
    return {
      label: 'Banned Hash',
      cls: 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/35',
    };
  }
  if (fd.plugin_status === 'suspicious') {
    return {
      label: 'Flagged Hash',
      cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35',
    };
  }
  if (fd.plugin_status === 'approved') {
    return {
      label: fd.is_official_otd ? 'Official OTD' : 'Approved',
      cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35',
    };
  }
  return {
    label: 'Unlisted Hash',
    cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/40',
  };
};

const fallbackFilterBadgeClass = (
  filterFullName: string,
  installedPlugins?: AnticheatOtdPlugin[],
): string => {
  if (filterFullName.toLowerCase().startsWith('opentabletdriver.')) {
    return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35';
  }
  const rootNs = filterFullName.split('.')[0]?.trim().toLowerCase() || '';
  const matches = (installedPlugins || []).filter((pl) => {
    const pLow = pl.name.trim().toLowerCase();
    return Boolean(pl.hash) && (pLow === rootNs || filterFullName.toLowerCase().startsWith(`${pLow}.`));
  });
  if (matches.some((m) => m.status === 'banned')) {
    return 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/35';
  }
  if (matches.some((m) => m.status === 'suspicious')) {
    return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35';
  }
  if (matches.length > 0 && matches.every((m) => m.status === 'approved')) {
    return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35';
  }
  return 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/40';
};

const renderFilterDetailsList = (
  details: AnticheatOtdFilterDetail[] | undefined,
  fallbackNames: string[],
  installedPlugins?: AnticheatOtdPlugin[],
) => {
  if (details && details.length > 0) {
    return (
      <div className="space-y-1.5">
        {details.map((fd, idx) => {
          const badge = filterSourceBadge(fd);
          return (
            <div
              key={`${fd.full_path || fd.name}-${idx}`}
              className="rounded-lg border border-card bg-gray-500/5 px-2 py-1.5 space-y-1"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[11px] text-gray-900 dark:text-white">
                  {fd.name}
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${badge.cls}`}>
                  {badge.label}
                </span>
                {fd.live_unsaved && (
                  <span
                    title="Active in OpenTabletDriver.Daemon RAM via Apply without being saved to settings.json on disk"
                    className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-500 border border-amber-500/40"
                  >
                    LIVE RAM (UNSAVED)
                  </span>
                )}
                {fd.plugin_dll && (
                  <span className="text-[10px] font-mono text-gray-500">
                    {fd.plugin_dll}
                    {fd.plugin_hash ? `:${fd.plugin_hash.slice(0, 8)}` : ''}
                  </span>
                )}
              </div>
              {fd.settings && fd.settings.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {fd.settings.map((st, sIdx) => (
                    <span
                      key={`${st.property}-${sIdx}`}
                      className="px-1.5 py-0.5 rounded bg-slate-500/15 text-gray-700 dark:text-gray-200 font-mono text-[10px]"
                    >
                      {st.property}={st.value}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (fallbackNames.length > 0) {
    return (
      <div className="flex flex-wrap gap-1">
        {fallbackNames.map((flt) => (
          <span
            key={flt}
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${fallbackFilterBadgeClass(
              flt,
              installedPlugins,
            )}`}
          >
            {flt}
          </span>
        ))}
      </div>
    );
  }

  return <span className="text-gray-400">None reported</span>;
};

// ---------------------------------------------------------------------------
// 3. OTD, Active Filters & Peripherals + Catalog Manager Tab
// ---------------------------------------------------------------------------

export const AdminAnticheatOtdTab: React.FC<{ onOpenDossier: (userId: number) => void }> = ({
  onOpenDossier,
}) => {
  const [view, setView] = useState<'users' | 'catalog'>('users');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [items, setItems] = useState<AnticheatProfileRow[]>([]);
  const [total, setTotal] = useState(0);
  const [topFilters, setTopFilters] = useState<Array<{ name: string; count: number; status?: string }>>([]);
  const [topPlugins, setTopPlugins] = useState<Array<{ name: string; count: number; status?: string }>>([]);
  const [topDrivers, setTopDrivers] = useState<Array<{ name: string; count: number }>>([]);
  const [catalog, setCatalog] = useState<OtdCatalogItem[]>([]);
  const [officialHashesCount, setOfficialHashesCount] = useState<number>(0);
  const [syncingOfficial, setSyncingOfficial] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dissectSample, setDissectSample] = useState<OtdDissectedSample | null>(null);
  const [dissectLoading, setDissectLoading] = useState(false);
  const dllFileInputRef = useRef<HTMLInputElement | null>(null);

  const openDissectByHash = async (sha16Raw: string | null | undefined, labelName?: string) => {
    const cleaned = (sha16Raw || '').replace(/^sha:/i, '').trim().toLowerCase().slice(0, 16);
    if (!cleaned) {
      toast.error('No SHA-256 hash recorded for this plugin');
      return;
    }
    setDissectLoading(true);
    try {
      const res = await adminAPI.getAnticheatOtdSample(cleaned);
      setDissectSample(res);
    } catch {
      toast.error(
        `Sample for ${labelName || cleaned} has not been uploaded yet. It will auto-upload on the player's next login (or use Upload .dll to Dissect).`,
      );
    } finally {
      setDissectLoading(false);
    }
  };

  const handleManualDllUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1_572_864) {
      toast.error('DLL exceeds 1.5 MB limit');
      return;
    }
    setDissectLoading(true);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      const b64 = btoa(binary);
      const res = await adminAPI.dissectUploadedOtdDll({
        file_name: file.name,
        dll_b64: b64,
      });
      setDissectSample(res);
      toast.success(`Dissected ${res.file_name} (${res.sha256_prefix.slice(0, 8)})`);
      if (view === 'users') loadUsers();
      else loadCatalog();
    } catch {
      toast.error('Failed to dissect uploaded DLL');
    } finally {
      setDissectLoading(false);
    }
  };

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getAnticheatOtd({
        search: search.trim() || undefined,
        status_filter: statusFilter,
        limit: 80,
      });
      setItems(res.items);
      setTotal(res.total);
      setTopFilters(res.top_filters);
      setTopPlugins(res.top_plugins);
      setTopDrivers(res.top_drivers || []);
    } catch {
      toast.error('Failed to load OTD telemetry');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getAnticheatOtdCatalog();
      setCatalog(res.items);
      if (typeof res.official_hashes_count === 'number') {
        setOfficialHashesCount(res.official_hashes_count);
      }
    } catch {
      toast.error('Failed to load OTD plugin catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSyncOfficialRepo = async () => {
    setSyncingOfficial(true);
    try {
      const res = await adminAPI.syncOfficialOtdCatalog(true);
      toast.success(
        `Verified against ${res.official_hashes_total} official OTD DLL hashes (+${res.new_hashes_added} new, ${res.catalog_auto_approved} auto-approved)`,
      );
      if (view === 'users') loadUsers();
      else loadCatalog();
    } catch {
      toast.error('Failed to sync official OTD Plugin Repository');
    } finally {
      setSyncingOfficial(false);
    }
  };

  useEffect(() => {
    if (view === 'users') loadUsers();
    else loadCatalog();
  }, [view, loadUsers, loadCatalog]);

  const setPluginStatus = async (
    pluginKey: string,
    displayName: string,
    hash: string | null,
    status: 'approved' | 'unknown' | 'suspicious' | 'banned',
  ) => {
    try {
      const res = await adminAPI.upsertAnticheatOtdCatalog({
        plugin_key: pluginKey,
        display_name: displayName,
        sha256_prefix: hash,
        status,
      });
      toast.success(
        `Marked "${displayName}" as ${status} (${res.profiles_recomputed} profile(s) updated)`,
      );
      if (view === 'users') loadUsers();
      else loadCatalog();
    } catch {
      toast.error('Failed to update plugin catalog');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView('users')}
            className={`px-3 py-1.5 text-xs rounded-lg font-medium ${
              view === 'users'
                ? 'bg-torii text-white'
                : 'bg-card border border-card text-gray-600 dark:text-gray-300'
            }`}
          >
            Players &amp; Active Filters ({total})
          </button>
          <button
            type="button"
            onClick={() => setView('catalog')}
            className={`px-3 py-1.5 text-xs rounded-lg font-medium ${
              view === 'catalog'
                ? 'bg-torii text-white'
                : 'bg-card border border-card text-gray-600 dark:text-gray-300'
            }`}
          >
            OTD Plugin Hash Catalog ({catalog.length})
          </button>
          <button
            type="button"
            onClick={handleSyncOfficialRepo}
            disabled={syncingOfficial}
            title="Verify plugin SHA-256 hashes against official OpenTabletDriver Plugin-Repository releases"
            className="px-3 py-1.5 text-xs rounded-lg font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {syncingOfficial
              ? 'Syncing Official OTD Hashes...'
              : `Sync Official OTD Hashes${officialHashesCount ? ` (${officialHashesCount})` : ''}`}
          </button>
          <input
            ref={dllFileInputRef}
            type="file"
            accept=".dll"
            onChange={handleManualDllUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={dissectLoading}
            onClick={() => dllFileInputRef.current?.click()}
            title="Upload any OpenTabletDriver .dll file to statically dissect imports and decompile to C#"
            className="px-3 py-1.5 text-xs rounded-lg font-medium bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/35 hover:bg-purple-500/25 disabled:opacity-50"
          >
            {dissectLoading ? 'Dissecting DLL...' : 'Upload .dll to Dissect'}
          </button>
        </div>

        {view === 'users' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${fieldClass} px-3 py-1.5 text-xs`}
            >
              <option value="all">All peripheral profiles</option>
              <option value="unlisted">Contains unlisted / non-official hash (Purple)</option>
              <option value="flagged">Suspicious, banned or virtual HID</option>
              <option value="watching_hid">Watching Raw Tablet ON</option>
              <option value="official">Contains official OTD hash (Green)</option>
              <option value="approved">Contains approved plugin</option>
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by player, driver, VID:PID, filter..."
              className={`${fieldClass} px-3 py-1.5 text-xs w-64`}
            />
          </div>
        )}
      </div>

      {view === 'users' && (topDrivers.length > 0 || topFilters.length > 0 || topPlugins.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-card border border-card rounded-xl p-3">
            <div className="text-xs font-semibold text-gray-700 dark:text-gray-200 mb-2">
              Active Drivers Detected
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topDrivers.length === 0 ? (
                <span className="text-xs text-gray-500">Waiting for driver telemetry</span>
              ) : (
                topDrivers.map((drv) => (
                  <button
                    key={drv.name}
                    type="button"
                    onClick={() => setSearch(drv.name)}
                    className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25"
                  >
                    {drv.name} ({drv.count})
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="bg-card border border-card rounded-xl p-3">
            <div className="text-xs font-semibold text-gray-700 dark:text-gray-200 mb-2">
              Most Used Active OTD Filters
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topFilters.length === 0 ? (
                <span className="text-xs text-gray-500">Waiting for updated client telemetry</span>
              ) : (
                topFilters.map((f) => (
                  <button
                    key={f.name}
                    type="button"
                    onClick={() => setSearch(f.name)}
                    className={`px-2 py-0.5 rounded-full text-[11px] hover:opacity-80 ${pluginStatusBadge(
                      f.status || 'unknown',
                    )}`}
                  >
                    {f.name} ({f.count})
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="bg-card border border-card rounded-xl p-3">
            <div className="text-xs font-semibold text-gray-700 dark:text-gray-200 mb-2">
              Most Seen OTD Plugins
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topPlugins.length === 0 ? (
                <span className="text-xs text-gray-500">No OTD plugins recorded yet</span>
              ) : (
                topPlugins.map((pl) => (
                  <button
                    key={pl.name}
                    type="button"
                    onClick={() => setSearch(pl.name)}
                    className={`px-2 py-0.5 rounded-full text-[11px] hover:opacity-80 ${pluginStatusBadge(
                      pl.status || 'unknown',
                    )}`}
                  >
                    {pl.name} ({pl.count})
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'users' ? (
        <div className="bg-card border border-card rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card text-gray-500 dark:text-gray-400">
                <th className="py-2 pr-3">Player</th>
                <th className="py-2 pr-3">Driver, Tablet &amp; USB HID</th>
                <th className="py-2 pr-3">Active Filters &amp; Settings</th>
                <th className="py-2 pr-3">Installed OTD Plugins (Click to Classify)</th>
                <th className="py-2 text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/60 dark:divide-gray-700/60">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">
                    Loading peripheral profiles...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">
                    No matching tablet, driver, or OTD profiles found.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.user_id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/40 align-top">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenDossier(row.user_id)}
                          className="font-semibold text-gray-900 dark:text-white hover:text-torii"
                        >
                          {row.username}
                        </button>
                        {row.watch_raw_hid && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-500 text-[9px] font-bold">
                            RAW WATCH
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        #{row.user_id} {row.display_hz ? `| ${row.display_hz}Hz` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 space-y-1">
                      <div className="flex flex-wrap items-center gap-1">
                        {row.active_driver && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                            {row.active_driver}
                          </span>
                        )}
                        {row.otd_output_mode && (
                          <span className="px-1.5 py-0.5 rounded bg-gray-500/15 text-gray-600 dark:text-gray-300 text-[10px]">
                            {row.otd_output_mode}
                          </span>
                        )}
                        {row.otd_settings_source === 'daemon_rpc' && (
                          <span
                            title="Active filter settings verified live from OpenTabletDriver.Daemon RAM over local RPC"
                            className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-500 text-[9px] font-bold"
                          >
                            RPC RAM
                          </span>
                        )}
                        {row.otd_daemon_hash && (
                          <span className="text-[10px] font-mono text-gray-400" title={`OTD daemon SHA-256: ${row.otd_daemon_hash}`}>
                            daemon:{row.otd_daemon_hash.slice(0, 8)}
                          </span>
                        )}
                      </div>
                      <div className="text-gray-900 dark:text-gray-100">
                        {row.tablet_model || '-'}
                      </div>
                      <div className="text-[11px] text-gray-500">{row.tablet_area || '-'}</div>
                      {(row.hid_devices || []).length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {(row.hid_devices || []).slice(0, 4).map((hid, hIdx) => (
                            <span
                              key={`${hid.vid_pid}-${hIdx}`}
                              className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                                hid.virtual_or_suspicious
                                  ? 'bg-red-500/15 text-red-500 border border-red-500/30 font-semibold'
                                  : 'bg-gray-500/10 text-gray-600 dark:text-gray-300'
                              }`}
                              title={`${hid.name} (${hid.kind} ${hid.usage_page})`}
                            >
                              {hid.vid_pid} {hid.name ? hid.name.slice(0, 18) : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {renderFilterDetailsList(
                        row.otd_filter_details,
                        row.otd_filters,
                        row.otd_plugins,
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.otd_plugins.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {row.otd_plugins.map((pl) => (
                            <div
                              key={pl.key}
                              title={
                                pl.notes ||
                                (pl.hash_mismatch
                                  ? 'Official OTD plugin name, but SHA-256 hash does NOT match any official Plugin Manager release!'
                                  : pl.is_official_otd
                                    ? 'Verified Official OTD Plugin Manager SHA-256 hash'
                                    : 'Unlisted SHA-256 hash (not in official OTD Plugin Manager)')
                              }
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] ${pluginStatusBadge(
                                pl.status,
                              )}`}
                            >
                              <span className="font-medium">{pl.name}</span>
                              {pl.hash && (
                                <span className="opacity-75 font-mono">{pl.hash.slice(0, 8)}</span>
                              )}
                              {pl.hash_mismatch && pl.status === 'unknown' && (
                                <span className="px-1 rounded bg-purple-600/30 text-purple-200 font-bold text-[9px]">
                                  !HASH
                                </span>
                              )}
                              {pl.hash && (!pl.is_official_otd || pl.has_sample) && (
                                <button
                                  type="button"
                                  disabled={dissectLoading}
                                  title={
                                    pl.has_sample
                                      ? pl.dissect_summary || 'View decompiled C# source and static PE/IL dissection'
                                      : 'Awaiting automatic client DLL sample upload on next session'
                                  }
                                  onClick={() => openDissectByHash(pl.hash, pl.name)}
                                  className={`px-1 py-0.2 rounded font-semibold text-[9px] ${
                                    pl.has_sample
                                      ? 'bg-cyan-500/25 text-cyan-400 hover:bg-cyan-500/35 border border-cyan-500/40'
                                      : 'bg-gray-500/15 text-gray-400 hover:bg-gray-500/25'
                                  }`}
                                >
                                  {pl.has_sample ? 'Dissect C#' : 'Await DLL'}
                                </button>
                              )}
                              {pl.status !== 'approved' && (
                                <button
                                  type="button"
                                  title="Approve plugin"
                                  onClick={() => setPluginStatus(pl.key, pl.name, pl.hash, 'approved')}
                                  className="ml-0.5 underline hover:opacity-80"
                                >
                                  OK
                                </button>
                              )}
                              {pl.status !== 'suspicious' && (
                                <button
                                  type="button"
                                  title="Flag as suspicious"
                                  onClick={() =>
                                    setPluginStatus(pl.key, pl.name, pl.hash, 'suspicious')
                                  }
                                  className="underline text-amber-500 hover:opacity-80"
                                >
                                  Flag
                                </button>
                              )}
                              {pl.status !== 'banned' && (
                                <button
                                  type="button"
                                  title="Mark as banned cheat plugin"
                                  onClick={() => setPluginStatus(pl.key, pl.name, pl.hash, 'banned')}
                                  className="underline text-red-500 hover:opacity-80"
                                >
                                  Ban
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">None</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenDossier(row.user_id)}
                        className="px-2 py-1 rounded bg-torii/15 text-torii hover:bg-torii/25"
                      >
                        Dossier
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-card border border-card rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card text-gray-500 dark:text-gray-400">
                <th className="py-2 pr-3">Plugin Name</th>
                <th className="py-2 pr-3">Key / SHA-256 Prefix</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Active Users</th>
                <th className="py-2 text-right">Set Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/60 dark:divide-gray-700/60">
              {catalog.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">
                    No OTD plugins indexed yet.
                  </td>
                </tr>
              ) : (
                catalog.map((item) => (
                  <tr key={item.plugin_key}>
                    <td className="py-2.5 pr-3 font-medium text-gray-900 dark:text-white">
                      <div>{item.display_name}</div>
                      {item.notes && (
                        <div className="text-[10px] font-normal text-gray-500">{item.notes}</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-gray-500">
                      {item.plugin_key}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${pluginStatusBadge(
                          item.status,
                        )}`}
                      >
                        {item.status === 'unknown'
                          ? 'unlisted'
                          : item.is_official_otd && item.status === 'approved'
                            ? 'official otd'
                            : item.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">{item.user_count}</td>
                    <td className="py-2.5 text-right space-x-1">
                      {(item.sha256_prefix || item.plugin_key.startsWith('sha:')) &&
                        (!item.is_official_otd || item.has_sample) && (
                          <button
                            type="button"
                            disabled={dissectLoading}
                            onClick={() =>
                              openDissectByHash(
                                item.sha256_prefix || item.plugin_key,
                                item.display_name,
                              )
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              item.has_sample
                                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 hover:bg-cyan-500/30'
                                : 'border border-card text-gray-400 hover:border-purple-400'
                            }`}
                          >
                            {item.has_sample ? 'Dissect C#' : 'Await DLL'}
                          </button>
                        )}
                      {(['approved', 'unknown', 'suspicious', 'banned'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={item.status === st}
                          onClick={() =>
                            setPluginStatus(
                              item.plugin_key,
                              item.display_name,
                              item.sha256_prefix,
                              st,
                            )
                          }
                          className="px-2 py-0.5 rounded border border-card text-[10px] hover:border-torii disabled:opacity-35"
                        >
                          {st}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
      <OtdDllDissectorModal
        sample={dissectSample}
        onClose={() => setDissectSample(null)}
        onUpdated={(next) => setDissectSample(next)}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Multi-Account & Hardware Clusters Tab
// ---------------------------------------------------------------------------

export const AdminAnticheatMultiAccountTab: React.FC<{
  onOpenDossier: (userId: number) => void;
}> = ({ onOpenDossier }) => {
  const [onlyBanned, setOnlyBanned] = useState(false);
  const [items, setItems] = useState<AnticheatProfileRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getAnticheatMultiAccount({
        only_banned_links: onlyBanned,
        limit: 80,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch {
      toast.error('Failed to load multi-account clusters');
    } finally {
      setLoading(false);
    }
  }, [onlyBanned]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="bg-card border border-card rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            Hardware &amp; Multi-Account Correlation Clusters ({total})
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Crosses HWID, HWID-V2, Device Token breadcrumbs, and AuthGuard 5-slot hardware scores.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
            <input
              type="checkbox"
              checked={onlyBanned}
              onChange={(e) => setOnlyBanned(e.target.checked)}
            />
            Banned links only
          </label>
          <button
            type="button"
            onClick={load}
            className="px-3 py-1.5 text-xs rounded-lg bg-torii/15 text-torii hover:bg-torii/25"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-card text-gray-500 dark:text-gray-400">
              <th className="py-2 pr-3">Player</th>
              <th className="py-2 pr-3">Evasion Score</th>
              <th className="py-2 pr-3">Banned Peers</th>
              <th className="py-2 pr-3">All Correlated Accounts</th>
              <th className="py-2 text-right">Dossier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200/60 dark:divide-gray-700/60">
            {loading && items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-500">
                  Loading hardware clusters...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-500">
                  No correlated hardware clusters found.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.user_id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => onOpenDossier(row.user_id)}
                      className="font-semibold text-gray-900 dark:text-white hover:text-torii"
                    >
                      {row.username} (#{row.user_id})
                    </button>
                    {row.is_restricted && (
                      <span className="ml-1.5 text-[10px] text-red-500 font-semibold">
                        RESTRICTED
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        row.hw_evasion_score >= 70 || row.banned_peer_ids.length > 0
                          ? severityBadgeClass('critical')
                          : row.hw_evasion_score >= 35
                            ? severityBadgeClass('warning')
                            : severityBadgeClass('info')
                      }`}
                    >
                      {row.hw_evasion_score > 0
                        ? `${row.hw_evasion_score} (${row.hw_evasion_verdict})`
                        : row.banned_peer_ids.length > 0
                          ? 'Banned peer match'
                          : 'Shared device'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    {(row.banned_peers || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {(row.banned_peers || []).map((peer) => (
                          <button
                            key={peer.id}
                            type="button"
                            onClick={() => onOpenDossier(peer.id)}
                            className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-500 text-[10px] font-medium hover:underline"
                          >
                            {peer.username} (#{peer.id})
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-400">None</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex flex-wrap gap-1">
                      {(row.correlated_users || []).slice(0, 8).map((peer) => (
                        <button
                          key={peer.id}
                          type="button"
                          onClick={() => onOpenDossier(peer.id)}
                          className="px-1.5 py-0.5 rounded bg-gray-500/15 text-gray-700 dark:text-gray-200 text-[10px] hover:underline"
                        >
                          {peer.username} (#{peer.id})
                        </button>
                      ))}
                      {(row.correlated_users || []).length > 8 && (
                        <span className="text-[10px] text-gray-500">
                          +{(row.correlated_users || []).length - 8} more
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDossier(row.user_id)}
                      className="px-2 py-1 rounded bg-torii/15 text-torii hover:bg-torii/25"
                    >
                      Dossier
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Dual-Cursor Raw USB HID vs. Game Replay Canvas Visualizer Modal
// ---------------------------------------------------------------------------

const DualCursorTraceModal: React.FC<{
  scoreId: number | null;
  onClose: () => void;
}> = ({ scoreId, onClose }) => {
  const [data, setData] = useState<AnticheatRawHidTraceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.5);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!scoreId) return;
    let cancelled = false;
    setLoading(true);
    setPlaying(false);
    adminAPI
      .getScoreRawHidTrace(scoreId)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        const firstT = res.trace?.points?.[0]?.[0] ?? 0;
        setCurrentTimeMs(firstT);
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load dual-cursor Raw HID trace');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scoreId]);

  const bounds = useMemo(() => {
    const pts = data?.trace?.points;
    if (!pts || pts.length === 0) return { minT: 0, maxT: 1000, peakT: 0, peakDev: 0 };
    let peakT = pts[0][0];
    let peakDev = 0;
    for (const p of pts) {
      const dev = Math.hypot(p[3] - p[1], p[4] - p[2]);
      if (dev > peakDev) {
        peakDev = dev;
        peakT = p[0];
      }
    }
    return {
      minT: pts[0][0],
      maxT: pts[pts.length - 1][0],
      peakT,
      peakDev,
    };
  }, [data]);

  useEffect(() => {
    if (!playing || !data?.trace?.points?.length) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) * speed;
      lastTs = now;
      setCurrentTimeMs((prev) => {
        const next = prev + dt;
        if (next >= bounds.maxT) {
          setPlaying(false);
          return bounds.maxT;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, bounds.maxT, data]);

  // Find current frame sample for numeric HUD readout
  const currentSample = useMemo(() => {
    const pts = data?.trace?.points;
    if (!pts || pts.length === 0) return null;
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pts[mid][0] < currentTimeMs) lo = mid + 1;
      else hi = mid;
    }
    return pts[lo];
  }, [data, currentTimeMs]);

  // Paint 512x384 dual-cursor playfield canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const trace = data?.trace;
    if (!canvas || !trace || !trace.points.length) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 1.5; // 768x576 physical canvas for crisp 512x384 playfield coords
    const w = 512 * scale;
    const h = 384 * scale;
    ctx.clearRect(0, 0, w, h);

    // Background & playfield grid
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let gx = 64; gx < 512; gx += 64) {
      ctx.beginPath();
      ctx.moveTo(gx * scale, 0);
      ctx.lineTo(gx * scale, h);
      ctx.stroke();
    }
    for (let gy = 64; gy < 384; gy += 64) {
      ctx.beginPath();
      ctx.moveTo(0, gy * scale);
      ctx.lineTo(w, gy * scale);
      ctx.stroke();
    }

    // Draw approaching/recent hitobjects around currentTimeMs [-250ms, +650ms]
    for (const hit of trace.hits) {
      const dt = hit[0] - currentTimeMs;
      if (dt < -250 || dt > 650) continue;
      const hx = hit[1] * scale;
      const hy = hit[2] * scale;
      const alpha = dt < 0 ? Math.max(0, 1 + dt / 250) * 0.45 : Math.max(0.2, 1 - dt / 650) * 0.85;

      // Hitcircle body
      ctx.beginPath();
      ctx.arc(hx, hy, 26 * scale, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha * 0.16})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(251, 191, 36, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Exact center dot
      ctx.beginPath();
      ctx.arc(hx, hy, 2.5 * scale, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
      ctx.fill();

      // Approach ring
      if (dt > 0) {
        const arRadius = (26 + (dt / 650) * 44) * scale;
        ctx.beginPath();
        ctx.arc(hx, hy, arRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(251, 191, 36, ${alpha * 0.5})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Collect trail window [currentTimeMs - 550ms, currentTimeMs]
    const windowPts = trace.points.filter(
      (p) => p[0] >= currentTimeMs - 550 && p[0] <= currentTimeMs + 8,
    );
    if (windowPts.length === 0) return;

    // 1. Divergence vectors (amber lines between Raw USB HID pen and Game Cursor when >= 2.5 px)
    for (const p of windowPts) {
      const dev = Math.hypot(p[3] - p[1], p[4] - p[2]);
      if (dev >= 2.5) {
        ctx.beginPath();
        ctx.moveTo(p[1] * scale, p[2] * scale);
        ctx.lineTo(p[3] * scale, p[4] * scale);
        ctx.strokeStyle = dev >= 6 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(245, 158, 11, 0.40)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // 2. Physical Raw USB HID Tablet Pen trail (Cyan)
    ctx.beginPath();
    windowPts.forEach((p, idx) => {
      const x = p[1] * scale;
      const y = p[2] * scale;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 3. Final Gamefield Replay Cursor trail (Rose/Pink)
    ctx.beginPath();
    windowPts.forEach((p, idx) => {
      const x = p[3] * scale;
      const y = p[4] * scale;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.90)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Current head markers
    const head = windowPts[windowPts.length - 1];
    const rx = head[1] * scale;
    const ry = head[2] * scale;
    const gx = head[3] * scale;
    const gy = head[4] * scale;

    // Raw HID Pen crosshair (Cyan)
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, 6 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - 9 * scale, ry);
    ctx.lineTo(rx + 9 * scale, ry);
    ctx.moveTo(rx, ry - 9 * scale);
    ctx.lineTo(rx, ry + 9 * scale);
    ctx.stroke();

    // Game Replay Cursor filled dot (Rose)
    ctx.beginPath();
    ctx.arc(gx, gy, 5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [data, currentTimeMs]);

  if (!scoreId) return null;

  const liveDeltaPx = currentSample
    ? Math.hypot(currentSample[3] - currentSample[1], currentSample[4] - currentSample[2])
    : 0;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-card rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-card pb-3">
          <div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Dual-Cursor Raw USB HID vs. Game Cursor Visualizer (Score #{scoreId})
            </h3>
            <div className="text-xs text-gray-500 flex flex-wrap gap-3 mt-0.5">
              <span className="text-cyan-400 font-semibold">Cyan Crosshair = Physical USB HID Pen</span>
              <span className="text-rose-400 font-semibold">Rose Dot = Final Game Replay Cursor</span>
              <span className="text-amber-400 font-semibold">Amber/Red Vectors = Magnetic Divergence</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-gray-500/15 hover:bg-gray-500/25 text-xs font-medium"
          >
            Close
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-500">Decompressing THID dual-cursor trace...</div>
        ) : !data || !data.trace ? (
          <div className="py-12 text-center text-sm text-gray-500">
            No dual-cursor coordinate trace stored on this score. Enable &quot;Watch Raw Tablet&quot; on the player dossier to force full trace capture on every submission.
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <div className="rounded-lg border border-card p-2">
                <div className="text-[10px] text-gray-500">Affine R^2</div>
                <div className="font-mono font-bold text-sm">{data.affine_r2.toFixed(4)}</div>
              </div>
              <div className="rounded-lg border border-card p-2">
                <div className="text-[10px] text-gray-500">Filter Lag</div>
                <div className="font-mono font-bold text-sm">{data.estimated_latency_ms.toFixed(1)} ms</div>
              </div>
              <div className="rounded-lg border border-card p-2">
                <div className="text-[10px] text-gray-500">RMS / Max Dev</div>
                <div className="font-mono font-bold text-sm">
                  {data.affine_rms_px.toFixed(1)} / {data.max_deviation_px.toFixed(1)} px
                </div>
              </div>
              <div className="rounded-lg border border-card p-2">
                <div className="text-[10px] text-gray-500">Target Pull</div>
                <div
                  className={`font-mono font-bold text-sm ${
                    data.target_pull_score >= 0.28 ? 'text-red-500' : 'text-emerald-500'
                  }`}
                >
                  {data.target_pull_score.toFixed(3)}
                </div>
              </div>
              <div className="rounded-lg border border-card p-2">
                <div className="text-[10px] text-gray-500">Lateral Pull</div>
                <div
                  className={`font-mono font-bold text-sm ${
                    data.lateral_pull_score >= 0.30 ? 'text-red-500' : 'text-emerald-500'
                  }`}
                >
                  {data.lateral_pull_score.toFixed(3)}
                </div>
              </div>
              <div className="rounded-lg border border-card p-2">
                <div className="text-[10px] text-gray-500">Live Delta</div>
                <div className="font-mono font-bold text-sm text-amber-400">
                  {liveDeltaPx.toFixed(2)} px
                </div>
              </div>
            </div>

            <div className="flex justify-center bg-slate-950 rounded-xl p-2 border border-slate-800">
              <canvas
                ref={canvasRef}
                width={768}
                height={576}
                className="w-full max-w-[768px] aspect-[4/3] rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="px-3 py-1.5 rounded-lg bg-torii text-white font-semibold"
              >
                {playing ? 'Pause' : 'Play'}
              </button>
              {([0.25, 0.5, 1.0] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono ${
                    speed === sp ? 'border-torii text-torii font-bold' : 'border-card text-gray-500'
                  }`}
                >
                  {sp}x
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setCurrentTimeMs(bounds.peakT);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 font-medium"
              >
                Jump to Max Divergence ({bounds.peakDev.toFixed(1)} px @ {(bounds.peakT / 1000).toFixed(2)}s)
              </button>
              <span className="ml-auto font-mono text-gray-500">
                {(currentTimeMs / 1000).toFixed(2)}s / {(bounds.maxT / 1000).toFixed(2)}s
              </span>
            </div>

            <input
              type="range"
              min={bounds.minT}
              max={bounds.maxT}
              step={4}
              value={currentTimeMs}
              onChange={(e) => {
                setPlaying(false);
                setCurrentTimeMs(Number(e.target.value));
              }}
              className="w-full accent-torii"
            />
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. Per-Player Unified Anticheat Dossier Modal
// ---------------------------------------------------------------------------

export const AdminAnticheatDossierModal: React.FC<{
  userId: number | null;
  onClose: () => void;
}> = ({ userId, onClose }) => {
  const [dossier, setDossier] = useState<AnticheatUserDossier | null>(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingWatch, setTogglingWatch] = useState(false);
  const [traceScoreId, setTraceScoreId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const data = await adminAPI.getAnticheatUserDossier(userId);
      setDossier(data);
      setNote(data.profile?.review_note || '');
    } catch {
      toast.error('Failed to load player dossier');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!userId) return null;

  const saveReview = async (status: 'open' | 'reviewed' | 'watching') => {
    setSaving(true);
    try {
      await adminAPI.setAnticheatReview(userId, { review_status: status, review_note: note });
      toast.success(`Saved review status: ${status}`);
      load();
    } catch {
      toast.error('Failed to save review');
    } finally {
      setSaving(false);
    }
  };

  const toggleWatchRawHid = async () => {
    const next = !(dossier?.profile?.watch_raw_hid ?? false);
    setTogglingWatch(true);
    try {
      await adminAPI.setAnticheatWatchRawHid(userId, next);
      toast.success(
        next
          ? 'Watch Raw Tablet enabled: client will upload full dual-cursor traces on score submissions'
          : 'Watch Raw Tablet disabled',
      );
      load();
    } catch {
      toast.error('Failed to toggle Watch Raw Tablet');
    } finally {
      setTogglingWatch(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-card rounded-2xl max-w-4xl w-full max-h-[88vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-card pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {dossier?.user.username || `User #${userId}`}
              </h2>
              <span className="text-xs text-gray-500">#{userId}</span>
              {dossier?.user.is_restricted && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/20 text-red-500">
                  RESTRICTED
                </span>
              )}
              {dossier?.profile && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${severityBadgeClass(
                    dossier.profile.risk_level === 'clean' ? 'ok' : dossier.profile.risk_level,
                  )}`}
                >
                  {dossier.profile.risk_level}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
              <Link to={`/users/${userId}`} className="text-torii hover:underline">
                Open Public Profile
              </Link>
              {dossier?.profile?.platform && <span>OS: {dossier.profile.platform}</span>}
              {dossier?.profile?.last_seen_at && (
                <span>Last seen: {formatDate(dossier.profile.last_seen_at)}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={togglingWatch}
              onClick={toggleWatchRawHid}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                dossier?.profile?.watch_raw_hid
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                  : 'bg-gray-500/10 text-gray-600 dark:text-gray-300 border-card hover:border-cyan-500/40'
              }`}
            >
              {dossier?.profile?.watch_raw_hid ? 'Watching Raw Tablet (ON)' : 'Watch Raw Tablet'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 rounded-lg bg-gray-500/15 hover:bg-gray-500/25 text-xs font-medium"
            >
              Close
            </button>
          </div>
        </div>

        {loading || !dossier ? (
          <div className="py-12 text-center text-sm text-gray-500">Loading player dossier...</div>
        ) : (
          <div className="space-y-4 text-xs">
            {/* Environment, OTD & Peripherals */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-card p-3 space-y-2">
                <div className="font-semibold text-gray-900 dark:text-white">
                  Tablet Driver, Active Filter Settings &amp; USB HID
                </div>
                <div className="text-gray-600 dark:text-gray-300">
                  Driver: <b>{dossier.profile?.active_driver || '-'}</b>
                  {dossier.profile?.otd_output_mode ? ` (${dossier.profile.otd_output_mode})` : ''}
                  {dossier.profile?.otd_version ? ` v${dossier.profile.otd_version}` : ''}
                  {dossier.profile?.otd_daemon_hash ? (
                    <span className="ml-1.5 font-mono text-[10px] text-gray-400">
                      daemon:{dossier.profile.otd_daemon_hash.slice(0, 10)}
                    </span>
                  ) : null}
                </div>
                <div className="text-gray-600 dark:text-gray-300">
                  Tablet: <b>{dossier.profile?.tablet_model || '-'}</b> | Area:{' '}
                  <b>{dossier.profile?.tablet_area || '-'}</b> | Display:{' '}
                  <b>{dossier.profile?.display_hz ? `${dossier.profile.display_hz}Hz` : '-'}</b> |
                  Offset:{' '}
                  <b>
                    {dossier.profile?.audio_offset_ms != null
                      ? `${dossier.profile.audio_offset_ms}ms`
                      : '-'}
                  </b>
                </div>
                <div>
                  <div className="text-[11px] text-gray-500 mb-1">Active OTD Filters &amp; Settings:</div>
                  {renderFilterDetailsList(
                    dossier.profile?.otd_filter_details,
                    dossier.profile?.otd_filters || [],
                    dossier.profile?.otd_plugins,
                  )}
                </div>
                <div>
                  <div className="text-[11px] text-gray-500 mb-1">Installed OTD Plugins:</div>
                  <div className="flex flex-wrap gap-1">
                    {(dossier.profile?.otd_plugins || []).length > 0 ? (
                      dossier.profile!.otd_plugins.map((pl) => (
                        <span
                          key={pl.key}
                          title={pl.notes || undefined}
                          className={`px-2 py-0.5 rounded ${pluginStatusBadge(pl.status)}`}
                        >
                          {pl.name} {pl.hash ? `(${pl.hash.slice(0, 8)})` : ''} [
                          {pl.status === 'unknown'
                            ? 'unlisted'
                            : pl.is_official_otd && pl.status === 'approved'
                              ? 'official'
                              : pl.status}
                          ]
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-400">None</span>
                    )}
                  </div>
                </div>
                {(dossier.profile?.detected_drivers || []).length > 0 && (
                  <div>
                    <div className="text-[11px] text-gray-500 mb-1">Detected Drivers / Input Utilities:</div>
                    <div className="flex flex-wrap gap-1">
                      {(dossier.profile?.detected_drivers || []).map((drv, idx) => (
                        <span
                          key={`${drv.id}-${idx}`}
                          className={`px-2 py-0.5 rounded text-[10px] ${
                            drv.suspicious
                              ? 'bg-red-500/15 text-red-500 border border-red-500/30 font-semibold'
                              : 'bg-gray-500/15 text-gray-700 dark:text-gray-200'
                          }`}
                          title={drv.config_summary || drv.process}
                        >
                          {drv.name}
                          {drv.config_summary ? ` (${drv.config_summary})` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {(dossier.profile?.hid_devices || []).length > 0 && (
                  <div>
                    <div className="text-[11px] text-gray-500 mb-1">Connected USB / RawInput HID Devices:</div>
                    <div className="flex flex-wrap gap-1">
                      {(dossier.profile?.hid_devices || []).map((hid, idx) => (
                        <span
                          key={`${hid.vid_pid}-${idx}`}
                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                            hid.virtual_or_suspicious
                              ? 'bg-red-500/15 text-red-500 border border-red-500/30 font-semibold'
                              : 'bg-gray-500/10 text-gray-600 dark:text-gray-300'
                          }`}
                        >
                          {hid.vid_pid} {hid.name} ({hid.kind})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-card p-3 space-y-2">
                <div className="font-semibold text-gray-900 dark:text-white">
                  Runtime Integrity &amp; Hardware Correlation
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      dossier.profile?.authguard_trap_flags
                        ? severityBadgeClass('critical')
                        : dossier.profile?.authguard_verified
                          ? severityBadgeClass('ok')
                          : severityBadgeClass('inconclusive')
                    }`}
                  >
                    AuthGuard:{' '}
                    {dossier.profile?.authguard_trap_flags
                      ? `TRAP 0x${dossier.profile.authguard_trap_flags.toString(16)}`
                      : dossier.profile?.authguard_verified
                        ? 'Verified'
                        : 'Not yet attested'}
                  </span>
                  {(dossier.profile?.integrity_signals || []).map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded bg-red-500/15 text-red-500 font-medium"
                    >
                      {s}
                    </span>
                  ))}
                  {(dossier.profile?.authguard_hook_classes || []).map((hc) => (
                    <span
                      key={hc}
                      className="px-2 py-0.5 rounded bg-red-500/15 text-red-500 font-medium"
                    >
                      {HOOK_CLASS_LABELS[hc] || `Hook #${hc}`}
                    </span>
                  ))}
                </div>
                <div className="text-gray-500 font-mono text-[11px] space-y-0.5">
                  <div>HWIDs: {dossier.hardware.hwids.length}</div>
                  <div>HWID-V2s: {dossier.hardware.hwid_v2s.length}</div>
                  <div>Device Tokens: {dossier.hardware.device_tokens.length}</div>
                </div>
                {(dossier.profile?.banned_peers || []).length > 0 && (
                  <div className="text-red-500 font-semibold">
                    Banned peers:{' '}
                    {dossier.profile!.banned_peers!.map((p) => `${p.username} (#${p.id})`).join(', ')}
                  </div>
                )}
              </div>
            </div>

            {/* Raw USB HID vs. Game Cursor Differential Scores */}
            <div className="rounded-xl border border-card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-gray-900 dark:text-white">
                  Raw USB HID vs. Game Cursor Differential Telemetry ({(dossier.recent_raw_hid_scores || []).length})
                </div>
                <span className="text-[11px] text-gray-500">
                  Compares physical USB sensor packets against final playfield cursor
                </span>
              </div>
              {(dossier.recent_raw_hid_scores || []).length === 0 ? (
                <div className="text-gray-400">
                  No Raw HID score telemetry recorded yet. Scores submitted from updated Windows clients populate this automatically.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-52 overflow-y-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-card text-gray-500">
                        <th className="py-1 pr-2">Score</th>
                        <th className="py-1 pr-2">VID:PID</th>
                        <th className="py-1 pr-2">Affine R^2</th>
                        <th className="py-1 pr-2">Lag</th>
                        <th className="py-1 pr-2">RMS / Max</th>
                        <th className="py-1 pr-2">Target / Lateral Pull</th>
                        <th className="py-1 pr-2">Synth Mouse</th>
                        <th className="py-1 text-right">Dual-Cursor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200/40 dark:divide-gray-700/40">
                      {(dossier.recent_raw_hid_scores || []).map((rh) => (
                        <tr key={rh.score_id}>
                          <td className="py-1.5 pr-2 font-mono">#{rh.score_id}</td>
                          <td className="py-1.5 pr-2 font-mono text-gray-500">
                            <div>
                              {rh.primary_vid_pid || (rh.has_tablet_correlation ? 'HID' : 'Mouse')}
                              {rh.raw_source === 'otd_rpc' && (
                                <span className="ml-1 px-1 py-0.2 rounded bg-cyan-500/15 text-cyan-400 text-[9px] font-semibold">
                                  OTD RPC
                                </span>
                              )}
                            </div>
                            {(rh.live_otd_filters || []).length > 0 && (
                              <div className="text-[9px] text-purple-400 truncate max-w-[160px]" title={(rh.live_otd_filters || []).map((f) => f.full_path || f.name).join(', ')}>
                                RAM: {(rh.live_otd_filters || []).map((f) => f.name).join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 pr-2 font-mono">
                            {rh.has_tablet_correlation ? rh.affine_r2.toFixed(4) : '-'}
                          </td>
                          <td className="py-1.5 pr-2 font-mono">
                            {rh.has_tablet_correlation ? (
                              <span className={rh.estimated_latency_ms < -1.5 ? 'text-amber-400 font-bold' : ''}>
                                {rh.estimated_latency_ms.toFixed(0)}ms
                                {rh.estimated_latency_ms < -1.5 ? ' LEAD' : ''}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-1.5 pr-2 font-mono">
                            {rh.has_tablet_correlation
                              ? `${rh.affine_rms_px.toFixed(1)} / ${rh.max_deviation_px.toFixed(1)}px`
                              : '-'}
                          </td>
                          <td className="py-1.5 pr-2 font-mono">
                            {rh.has_tablet_correlation ? (
                              <span
                                className={
                                  rh.target_pull_score >= 0.28 || rh.lateral_pull_score >= 0.30
                                    ? 'text-red-500 font-bold'
                                    : 'text-emerald-500'
                                }
                              >
                                {rh.target_pull_score.toFixed(3)} / {rh.lateral_pull_score.toFixed(3)}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-1.5 pr-2 font-mono">
                            <span className={rh.intermittent_synthetic ? 'text-red-500 font-bold' : ''}>
                              {(rh.synthetic_mouse_ratio * 100).toFixed(0)}%
                              {rh.intermittent_synthetic ? ' (MIXED)' : ''}
                            </span>
                          </td>
                          <td className="py-1.5 text-right">
                            {rh.has_trace ? (
                              <button
                                type="button"
                                onClick={() => setTraceScoreId(rh.score_id)}
                                className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 font-semibold"
                              >
                                Open Canvas
                              </button>
                            ) : (
                              <span className="text-gray-500">Summary only</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Unsubmitted & Missing Local Replays */}
            {((dossier.profile?.no_replay_count ?? 0) > 0 ||
              (dossier.profile?.local_missing_replay_count ?? 0) > 0 ||
              (dossier.profile?.recovered_replay_count ?? 0) > 0 ||
              (dossier.profile?.no_replay_details?.length ?? 0) > 0) && (
              <div className="rounded-xl border border-card p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-gray-900 dark:text-white">
                    Unsubmitted &amp; Local Replay Recovery Audit
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-500">
                      Pending No-Replay: {dossier.profile?.no_replay_count ?? 0}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        (dossier.profile?.local_missing_replay_count ?? 0) > 0
                          ? 'bg-red-500/20 text-red-400 border border-red-500/40 font-bold'
                          : 'bg-gray-500/15 text-gray-500'
                      }`}
                    >
                      Missing On Player PC: {dossier.profile?.local_missing_replay_count ?? 0}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500">
                      Auto-Recovered: {dossier.profile?.recovered_replay_count ?? 0}
                    </span>
                  </div>
                </div>

                {(dossier.profile?.no_replay_details?.length ?? 0) > 0 && (
                  <div className="overflow-x-auto max-h-48 overflow-y-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-card text-gray-500">
                          <th className="py-1 pr-2">Score</th>
                          <th className="py-1 pr-2">Beatmap</th>
                          <th className="py-1 pr-2">Mode / Mods</th>
                          <th className="py-1 pr-2">Acc / Combo</th>
                          <th className="py-1 pr-2">Local PC Check</th>
                          <th className="py-1 text-right">Ended</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200/40 dark:divide-gray-700/40">
                        {(dossier.profile?.no_replay_details || []).map((nr) => (
                          <tr key={nr.score_id}>
                            <td className="py-1 pr-2 font-mono">#{nr.score_id}</td>
                            <td className="py-1 pr-2 font-mono">
                              {nr.beatmap_id ? `#${nr.beatmap_id}` : '-'}
                            </td>
                            <td className="py-1 pr-2">
                              {nr.gamemode}{' '}
                              {nr.mods && nr.mods.length > 0 ? `+${nr.mods.join('')}` : 'NM'}
                            </td>
                            <td className="py-1 pr-2 font-mono">
                              {(nr.accuracy * 100).toFixed(2)}% ({nr.max_combo}x)
                            </td>
                            <td className="py-1 pr-2">
                              {nr.local_missing ? (
                                <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                                  NOT ON PC ({nr.local_reason || 'missing'})
                                </span>
                              ) : (
                                <span className="text-amber-500">Awaiting client sync</span>
                              )}
                            </td>
                            <td className="py-1 text-right text-gray-400">
                              {formatDate(nr.ended_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Recent Slitwrist Replay Analyses */}
            <div className="rounded-xl border border-card p-3 space-y-2">
              <div className="font-semibold text-gray-900 dark:text-white">
                Recent Slitwrist Score Analyses ({dossier.recent_analyses.length})
              </div>
              {dossier.recent_analyses.length === 0 ? (
                <div className="text-gray-400">No analyzed scores yet.</div>
              ) : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {dossier.recent_analyses.map((a) => (
                    <div
                      key={a.score_id}
                      className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-card/50 last:border-0"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${severityBadgeClass(
                            a.verdict,
                          )}`}
                        >
                          {a.verdict}
                        </span>
                        <span className="font-mono">Score #{a.score_id}</span>
                        <span className="text-gray-500">
                          conf {(a.confidence * 100).toFixed(0)}% | trust{' '}
                          {a.trust_factor_applied.toFixed(0)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {a.detectors_fired.map((d) => (
                          <span
                            key={d}
                            className="px-1.5 py-0.5 rounded bg-gray-500/15 text-[10px]"
                          >
                            {d}
                          </span>
                        ))}
                        <span className="text-gray-400 ml-1">{formatDate(a.analyzed_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Staff Review Note & Actions */}
            <div className="rounded-xl border border-card p-3 space-y-2">
              <div className="font-semibold text-gray-900 dark:text-white">
                Staff Review ({dossier.profile?.review_status || 'open'})
              </div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Add internal review notes (e.g. verified legit OTD filter, LAN cafe, shadow watch)..."
                className={`${fieldClass} w-full px-3 py-2 text-xs`}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveReview('reviewed')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/30 font-medium"
                >
                  Mark Reviewed
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveReview('watching')}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 hover:bg-amber-500/30 font-medium"
                >
                  Keep Watching
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveReview('open')}
                  className="px-3 py-1.5 rounded-lg bg-gray-500/15 text-gray-700 dark:text-gray-200 hover:bg-gray-500/25 font-medium"
                >
                  Re-open
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <DualCursorTraceModal scoreId={traceScoreId} onClose={() => setTraceScoreId(null)} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. OTD Plugin DLL Static Dissector & C# Decompiler Modal
// ---------------------------------------------------------------------------

const OtdDllDissectorModal: React.FC<{
  sample: OtdDissectedSample | null;
  onClose: () => void;
  onUpdated: (next: OtdDissectedSample) => void;
}> = ({ sample, onClose, onUpdated }) => {
  const [redecompiling, setRedecompiling] = useState(false);
  const [showRefs, setShowRefs] = useState(false);

  if (!sample) return null;

  const handleCopyCode = async () => {
    if (!sample.decompiled_csharp) return;
    try {
      await navigator.clipboard.writeText(sample.decompiled_csharp);
      toast.success('Copied decompiled C# to clipboard');
    } catch {
      toast.error('Clipboard copy failed');
    }
  };

  const handleRedecompile = async () => {
    setRedecompiling(true);
    try {
      const res = await adminAPI.redecompileAnticheatOtdSample(sample.sha256_prefix);
      onUpdated(res);
      toast.success('Re-ran static dissector and C# decompiler');
    } catch {
      toast.error('Failed to re-decompile stored sample');
    } finally {
      setRedecompiling(false);
    }
  };

  const threatBadgeCls =
    sample.threat_level === 'critical'
      ? 'bg-red-500/20 text-red-400 border border-red-500/40'
      : sample.threat_level === 'suspicious'
        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
        : sample.threat_level === 'review'
          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-card rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-card">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-gray-900 dark:text-white">
                {sample.file_name}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${threatBadgeCls}`}>
                {sample.threat_level}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-500/15 text-gray-600 dark:text-gray-300 font-mono text-[10px]">
                {sample.is_managed_dotnet ? '.NET CIL Assembly' : 'Native PE'} ({sample.machine || 'AnyCPU'})
              </span>
              <span className="text-gray-500 font-mono text-[10px]">
                {(sample.file_size / 1024).toFixed(1)} KB
              </span>
            </div>
            <div className="text-[11px] font-mono text-gray-500 mt-0.5 break-all">
              SHA-256: {sample.sha256_full}
              {sample.assembly_name ? ` | Assembly: ${sample.assembly_name} v${sample.assembly_version || '?'}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {sample.has_binary && (
              <button
                type="button"
                disabled={redecompiling}
                onClick={handleRedecompile}
                className="px-2.5 py-1 rounded-lg border border-card text-gray-700 dark:text-gray-200 hover:border-torii disabled:opacity-50"
              >
                {redecompiling ? 'Decompiling...' : 'Re-decompile'}
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-500 hover:bg-cyan-500/30 font-semibold"
            >
              Copy C#
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg bg-gray-500/15 text-gray-700 dark:text-gray-200 hover:bg-gray-500/25"
            >
              Close
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {sample.summary && (
            <div className="rounded-xl border border-card bg-slate-500/5 p-3 text-gray-800 dark:text-gray-100">
              <span className="font-semibold">Forensic Summary: </span>
              {sample.summary}
            </div>
          )}

          {sample.suspicious_imports.length > 0 && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 space-y-1">
              <div className="font-bold text-red-400">
                High-Risk External / OS API Imports Detected ({sample.suspicious_imports.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sample.suspicious_imports.map((imp) => (
                  <span
                    key={imp}
                    className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 font-mono text-[10px]"
                  >
                    {imp}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {sample.pipeline_positions.map((pp) => (
              <span
                key={pp}
                className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-400 font-semibold text-[10px]"
              >
                PipelinePosition.{pp}
              </span>
            ))}
            {sample.capability_flags.map((cf) => (
              <span
                key={cf}
                className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                  cf.includes('memory') || cf.includes('screen') || cf.includes('injection') || cf.includes('ipc') || cf.includes('hook')
                    ? 'bg-red-500/20 text-red-400 font-bold'
                    : 'bg-purple-500/15 text-purple-300'
                }`}
              >
                {cf}
              </span>
            ))}
          </div>

          {sample.plugin_classes.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {sample.plugin_classes.map((cls) => (
                <div key={cls.full_name} className="rounded-lg border border-card p-2.5 space-y-1">
                  <div className="font-mono font-semibold text-gray-900 dark:text-white">
                    {cls.full_name}
                    {cls.plugin_name ? ` ("${cls.plugin_name}")` : ''}
                  </div>
                  {cls.base_type && (
                    <div className="font-mono text-[10px] text-gray-500">extends {cls.base_type}</div>
                  )}
                  {cls.properties.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {cls.properties.map((pr) => (
                        <span
                          key={pr}
                          className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px]"
                        >
                          [Property] {pr}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {(sample.referenced_types.length > 0 || sample.user_strings.length > 0) && (
            <div>
              <button
                type="button"
                onClick={() => setShowRefs((v) => !v)}
                className="text-[11px] text-cyan-500 hover:underline font-medium"
              >
                {showRefs ? 'Hide' : 'Show'} Metadata TypeRefs ({sample.referenced_types.length}) &amp; String Literals ({sample.user_strings.length})
              </button>
              {showRefs && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                  <div className="rounded-lg border border-card p-2 max-h-40 overflow-y-auto font-mono text-[10px] text-gray-500 space-y-0.5">
                    {sample.referenced_types.map((rt) => (
                      <div key={rt}>{rt}</div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-card p-2 max-h-40 overflow-y-auto font-mono text-[10px] text-gray-500 space-y-0.5">
                    {sample.user_strings.map((us, i) => (
                      <div key={`${i}-${us.slice(0, 12)}`}>{JSON.stringify(us)}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <div className="text-[11px] font-semibold text-gray-700 dark:text-gray-200 mb-1">
              Decompiled C# Source (ICSharpCode.Decompiler)
            </div>
            <pre className="rounded-xl border border-card bg-slate-950 text-slate-100 p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-[52vh] overflow-y-auto whitespace-pre">
              {sample.decompiled_csharp || '// No decompiled output available.'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
