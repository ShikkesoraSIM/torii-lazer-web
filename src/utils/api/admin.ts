import { api } from './client';
import type { ModCatalogByRuleset } from '../../types/mods';
import { loadBundledModsCatalog } from '../../data/modsCatalog';

export interface RecalcTask {
  id: number;
  kind: 'user_pp';
  target_user_id: number;
  target_username: string | null;
  actor_username: string | null;
  status: 'pending' | 'running' | 'completed' | 'failed';
  enqueued_at: string;
  started_at: string | null;
  completed_at: string | null;
  error: string | null;
  stdout_tail: string;
}

export interface PreviousUsernamesResult {
  user_id: number;
  username: string;
  avatar_url: string | null;
  previous_usernames: string[];
}

export interface ManualSubmitPreview {
  can_submit: boolean;
  player_name: string;
  mode: string;
  total_score: number;
  max_combo: number;
  accuracy: number;
  mods: string[];
  played_at: string;
  counts: { great: number; ok: number; meh: number; miss: number; geki: number; katu: number };
  resolved_user: { id: number; username: string } | null;
  resolved_beatmap: { id: number; version: string; status: string } | null;
  warnings: string[];
}

export interface ManualSubmitResult {
  score_id: number;
  user_id: number;
  username: string;
  beatmap_id: number;
  beatmap_version: string;
  accuracy: number;
  rank: string;
  total_score: number;
  mods: string[];
  new_global_rank: number | null;
}

export interface UsernameChangeRequest {
  id: number;
  user_id: number;
  username: string | null;
  avatar_url: string | null;
  current_username: string;
  requested_username: string;
  status: 'pending' | 'approved' | 'rejected';
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by_id: number | null;
}

export interface UsernameChangeRequestList {
  total: number;
  page: number;
  per_page: number;
  requests: UsernameChangeRequest[];
}

export interface ProfileMediaReview {
  id: number;
  user_id: number;
  username: string | null;
  media_type: 'avatar' | 'cover';
  url: string;
  status: 'pending' | 'revoked' | 'resolved';
  is_current: boolean;
  created_at: string;
  reviewed_at: string | null;
}

export interface ProfileMediaReviewList {
  total: number;
  page: number;
  per_page: number;
  items: ProfileMediaReview[];
}

export const adminAPI = {
  // Statistics
  getStats: async () => {
    const response = await api.get('/api/private/admin/stats');
    return response.data;
  },

  // Users
  getUsers: async (params?: { search?: string; limit?: number }) => {
    // Backwards compatible: no params returns the full table (the
    // historical behaviour). With params the backend filters by
    // username substring and caps the row count -- useful for
    // autocomplete pickers (e.g. user-recalc dropdown) that don't
    // want to ship hundreds of MB of users to the browser.
    const response = await api.get('/api/private/admin/users', { params });
    return response.data;
  },

  // ─── Per-user recalculation queue ──────────────────────────────────
  // Fire-and-forget - the POST returns immediately; poll the GET for
  // pending/running/recent state. The actual subprocess that does the
  // work lives behind app/service/recalculation_service.py on the
  // server, with a single concurrent worker so multiple admins can
  // queue without stepping on each other.

  recalculateUser: async (userId: number) => {
    const response = await api.post(`/api/private/admin/recalculate/user/${userId}`);
    return response.data as RecalcTask;
  },

  getRecalculationStatus: async () => {
    const response = await api.get('/api/private/admin/recalculate/status');
    return response.data as {
      running: RecalcTask | null;
      pending: RecalcTask[];
      pending_count: number;
      recent: RecalcTask[];
    };
  },

  // Manual score submission - upload a player's .osr and land the play.
  // Preview is a dry-run (parse + resolve, no writes); commit inserts it.
  // FormData fields: `replay` (the .osr File) + optional `user_id`. Do NOT
  // set Content-Type - axios derives multipart/form-data from the FormData.
  manualSubmitPreview: async (formData: FormData) => {
    const response = await api.post('/api/private/admin/manual-submit/preview', formData);
    return response.data as ManualSubmitPreview;
  },

  manualSubmitCommit: async (formData: FormData) => {
    const response = await api.post('/api/private/admin/manual-submit/commit', formData);
    return response.data as ManualSubmitResult;
  },

  getUser: async (userId: number) => {
    const response = await api.get(`/api/private/admin/users/${userId}`);
    return response.data;
  },

  updateUser: async (userId: number, userData: {
    username?: string;
    country_code?: string | null;
    is_qat?: boolean;
    is_gmt?: boolean;
    is_admin?: boolean;
    badge?: string | object | object[] | null;
  }) => {
    const response = await api.patch(`/api/private/admin/users/${userId}`, userData);
    return response.data;
  },

  // Manually grant N months of supporter time to a user. Routes through
  // the SAME `apply_supporter_grant` code path the Ko-fi webhook and the
  // admin donation-match endpoint use, so the resulting supporter state
  // (is_supporter / has_supported / donor_end_at / total_supporter_months
  // / support_level) is identical to what a real donation would produce.
  //
  // Use this instead of trying to grant supporter via the `badge` field -
  // adding a badge alone doesn't flip the supporter booleans the client
  // checks for gating (e.g. the UI accent hue picker). The user must log
  // out and back in for client-cached LocalUser to refetch and unlock
  // those gated features.
  grantSupporter: async (
    userId: number,
    body: { months: number; reason?: string },
  ) => {
    const response = await api.post(
      `/api/private/admin/users/${userId}/grant-supporter`,
      body,
    );
    return response.data as {
      user_id: number;
      username: string;
      months_granted: number;
      total_supporter_months: number;
      donor_end_at: string | null;
      is_currently_supporting: boolean;
    };
  },

  banUser: async (userId: number) => {
    const response = await api.post(`/api/private/admin/users/${userId}/ban`);
    return response.data;
  },

  unbanUser: async (userId: number) => {
    const response = await api.post(`/api/private/admin/users/${userId}/unban`);
    return response.data;
  },

  wipeUserStats: async (userId: number, mode: string) => {
    const response = await api.post(`/api/private/admin/users/${userId}/wipe`, { mode });
    return response.data;
  },

  // Scores
  getScores: async () => {
    const response = await api.get('/api/private/admin/scores');
    return response.data;
  },

  // Beatmaps
  getBeatmaps: async (page: number = 1, limit: number = 25, search: string = '') => {
    const params = new URLSearchParams();
    params.append('page', page.toString());
    params.append('limit', limit.toString());
    if (search) {
      params.append('search', search);
    }
    const response = await api.get(`/api/private/admin/beatmaps?${params.toString()}`);
    return response.data;
  },

  searchBeatmaps: async (query: string, limit = 50) => {
    const params = new URLSearchParams();
    params.append('q', query);
    params.append('limit', limit.toString());
    const response = await api.get(`/api/private/admin/beatmaps/search?${params.toString()}`);
    return response.data;
  },

  getBeatmap: async (id: string | number) => {
    const response = await api.get(`/api/private/admin/beatmaps/${id}`);
    return response.data;
  },

  updateRankStatus: async (id: string | number, status: string) => {
    const response = await api.post(`/api/private/admin/beatmaps/${id}/rank`, { status });
    return response.data;
  },

  banBeatmap: async (id: string | number) => {
    const response = await api.post(`/api/private/admin/beatmaps/${id}/ban`);
    return response.data;
  },

  // Beatmap Blacklist
  getBlacklistedBeatmaps: async () => {
    const response = await api.get('/api/private/admin/beatmaps/blacklist');
    return response.data;
  },

  // Bans every difficulty in the set. Backend inserts one BannedBeatmaps
  // row per beatmap, all sharing this beatmapset_id. Use removeBlacklistedBeatmapSet
  // to undo as a unit.
  addBlacklistedBeatmapSet: async (beatmapsetId: number) => {
    const response = await api.post('/api/private/admin/beatmaps/blacklist', { beatmapset_id: beatmapsetId });
    return response.data;
  },

  // Bans a single difficulty. Coexists fine with set-level bans (same
  // table, just one row instead of N).
  addBlacklistedBeatmap: async (beatmapId: number) => {
    const response = await api.post('/api/private/admin/beatmaps/blacklist', { beatmap_id: beatmapId });
    return response.data;
  },

  // Removes every banned difficulty whose beatmapset_id matches.
  removeBlacklistedBeatmapSet: async (beatmapsetId: number) => {
    const response = await api.delete(`/api/private/admin/beatmaps/blacklist/${beatmapsetId}`);
    return response.data;
  },

  // Removes one specific difficulty.
  removeBlacklistedSingleBeatmap: async (beatmapId: number) => {
    const response = await api.delete(`/api/private/admin/beatmaps/blacklist/beatmap/${beatmapId}`);
    return response.data;
  },

  // Badges
  getBadges: async () => {
    const response = await api.get('/api/private/admin/user-badges');
    return response.data;
  },

  createBadge: async (badgeData: {
    description: string;
    image_url: string;
    image_2x_url?: string;
    url?: string;
    awarded_at?: string;
    user_id?: number | null;
  }) => {
    const response = await api.post('/api/private/admin/user-badges', badgeData);
    return response.data;
  },

  updateBadge: async (badgeId: number, badgeData: {
    description?: string;
    image_url?: string;
    image_2x_url?: string;
    url?: string;
    awarded_at?: string;
    user_id?: number | null;
  }) => {
    const response = await api.patch(`/api/private/admin/user-badges/${badgeId}`, badgeData);
    return response.data;
  },

  deleteBadge: async (badgeId: number) => {
    const response = await api.delete(`/api/private/admin/user-badges/${badgeId}`);
    return response.data;
  },

  // Daily Challenge - Enhanced to match osu.Game structure
  getDailyChallenge: async (date: string) => {
    const response = await api.get(`/api/private/admin/daily-challenge/${date}`);
    return response.data;
  },

  listDailyChallenges: async (params?: {
    page?: number;
    per_page?: number;
    date_from?: string;
    date_to?: string;
  }) => {
    const response = await api.get('/api/private/admin/daily-challenges', { params });
    return response.data;
  },

  createDailyChallenge: async (challengeData: {
    date: string;
    beatmap_id: number;
    ruleset_id: number;
    required_mods: string;
    allowed_mods: string;
    room_id?: number;
    max_attempts?: number;
    time_limit?: number;
  }) => {
    const response = await api.post('/api/private/admin/daily-challenge', challengeData);
    return response.data;
  },

  updateDailyChallenge: async (date: string, challengeData: {
    beatmap_id?: number;
    ruleset_id?: number;
    required_mods?: string;
    allowed_mods?: string;
    room_id?: number;
    max_attempts?: number;
    time_limit?: number;
  }) => {
    const response = await api.patch(`/api/private/admin/daily-challenge/${date}`, challengeData);
    return response.data;
  },

  deleteDailyChallenge: async (date: string) => {
    const response = await api.delete(`/api/private/admin/daily-challenge/${date}`);
    return response.data;
  },

  triggerDailyChallenge: async () => {
    const response = await api.post('/api/private/admin/daily-challenge/trigger');
    return response.data;
  },

  /**
   * Roll a random ranked beatmap for a daily challenge.
   * - With `create_challenge: false` (default): preview only, returns
   *   the rolled beatmap so the admin can confirm before committing.
   * - With `create_challenge: true`: persists a DailyChallenge row for
   *   the given date (or today UTC if `date` omitted) using the
   *   rolled beatmap.
   *
   * Errors:
   *   404 - no beatmap matched the filters; loosen the star range.
   *   409 - a challenge already exists for that date.
   */
  pickRandomDailyChallenge: async (payload: {
    date?: string; // YYYY-MM-DD; defaults to today UTC server-side.
    ruleset_id?: number; // 0=osu, 1=taiko, 2=fruits, 3=mania
    min_difficulty?: number | null;
    max_difficulty?: number | null;
    required_mods?: string;
    allowed_mods?: string;
    create_challenge?: boolean;
  }) => {
    const response = await api.post('/api/private/admin/daily-challenge/random', payload);
    return response.data as {
      created: boolean;
      date?: string;
      beatmap: {
        beatmap_id: number;
        beatmapset_id: number;
        version: string;
        difficulty_rating: number;
        mode: string;
        total_length: number;
        bpm?: number;
        title?: string;
        artist?: string;
        creator?: string;
      };
    };
  },

  getDailyChallengeStats: async (userId: number) => {
    const response = await api.get(`/api/private/admin/daily-challenge/stats/${userId}`);
    return response.data;
  },

  /**
   * Fetch the mod catalog (every available mod across rulesets, with
   * settings + incompatibility metadata) used by the Daily Challenge
   * mod picker.
   *
   * Tries the server endpoint first. If the endpoint isn't deployed
   * yet (older server) or the request fails for any reason, silently
   * falls back to the catalog bundled in the frontend (a copy of
   * `g0v0-server/static/mods.json`). The bundled copy is generally
   * accurate because Torii's mod set rarely changes.
   *
   * Shape normalisation: the server's `API_MODS` is a
   * `dict[ruleset_id, dict[acronym, Mod]]` - an inner DICT keyed by
   * mod acronym. The bundled JSON (read straight from `mods.json`) is
   * a `dict[ruleset_id, Mod[]]` - an inner ARRAY. The picker expects
   * the array shape, so we normalise the server response here.
   */
  getModsCatalog: async (): Promise<ModCatalogByRuleset> => {
    /** Pull only entries that look like a real Mod definition - guards against
     *  a future server adding metadata keys (e.g. `_checksum`) that would
     *  otherwise pollute the array fed to ModPicker. M4 audit fix. */
    const looksLikeMod = (v: unknown): boolean =>
      !!v && typeof v === 'object' && !Array.isArray(v) && typeof (v as { Acronym?: unknown }).Acronym === 'string';

    const normalize = (raw: unknown): ModCatalogByRuleset | null => {
      if (!raw || typeof raw !== 'object') return null;
      const out: ModCatalogByRuleset = {};
      for (const [ruleset, value] of Object.entries(raw as Record<string, unknown>)) {
        if (Array.isArray(value)) {
          out[ruleset] = value.filter(looksLikeMod) as ModCatalogByRuleset[string];
        } else if (value && typeof value === 'object') {
          // dict-of-acronym → array, dropping anything that isn't a Mod definition.
          out[ruleset] = (Object.values(value).filter(looksLikeMod) as ModCatalogByRuleset[string]);
        } else {
          // Unrecognised shape - bail to bundled fallback.
          return null;
        }
      }
      return out;
    };

    try {
      const response = await api.get('/api/private/admin/mods-catalog');
      const normalized = normalize(response.data?.rulesets);
      return normalized ?? await loadBundledModsCatalog();
    } catch {
      // 404 (endpoint missing on old server) or any network error -
      // fall back to the bundled copy.
      return await loadBundledModsCatalog();
    }
  },

  // ─── Changelog editor ──────────────────────────────────────────────
  // All under /api/private/changelog (mounted in app/router/private/router.py
  // by including the changelog router with prefix="/changelog"). Pure
  // admin-only; the public read endpoints stay at /api/v2/changelog and
  // automatically prefer DB rows over the hardcoded historical builds.

  getChangelogStreams: async () => {
    const response = await api.get('/api/private/changelog/streams');
    return response.data as Array<{
      id: number;
      name: string;
      display_name: string;
      is_featured: boolean;
      user_count: number;
      created_at: string;
      updated_at: string;
    }>;
  },

  createChangelogStream: async (payload: {
    name: string;
    display_name: string;
    is_featured?: boolean;
    user_count?: number;
  }) => {
    const response = await api.post('/api/private/changelog/streams', payload);
    return response.data;
  },

  getChangelogBuilds: async () => {
    const response = await api.get('/api/private/changelog/admin/builds');
    return response.data as Array<{
      id: number;
      version: string;
      display_version: string;
      stream_name: string;
      stream_id: number;
      users: number;
      created_at: string | null;
      github_url: string | null;
      entry_count: number;
    }>;
  },

  getChangelogEntries: async (buildId: number) => {
    const response = await api.get(`/api/private/changelog/admin/entries/${buildId}`);
    return response.data as Array<{
      id: number;
      type: string;
      category: string;
      title: string;
      major: boolean;
      url: string | null;
      github_pull_request_id: number | null;
      created_at: string | null;
    }>;
  },

  createChangelogBuild: async (payload: {
    stream_id: number;
    version: string;
    display_version: string;
    users?: number;
    created_at?: string;
    github_url?: string | null;
  }) => {
    const response = await api.post('/api/private/changelog/builds', payload);
    return response.data;
  },

  deleteChangelogBuild: async (buildId: number) => {
    const response = await api.delete(`/api/private/changelog/builds/${buildId}`);
    return response.data;
  },

  createChangelogEntry: async (payload: {
    build_id: number;
    repository?: string;
    github_pull_request_id?: number | null;
    github_url?: string | null;
    url?: string | null;
    type: string;
    category: string;
    title: string;
    message_html?: string;
    major?: boolean;
  }) => {
    const response = await api.post('/api/private/changelog/entries', payload);
    return response.data;
  },

  deleteChangelogEntry: async (entryId: number) => {
    const response = await api.delete(`/api/private/changelog/entries/${entryId}`);
    return response.data;
  },

  getGitHubCommits: async (repo: string = 'shikkesora/torii-osu', perPage: number = 20) => {
    const response = await api.get('/api/private/changelog/github/commits', {
      params: { repo, per_page: perPage },
    });
    // Endpoint returns either an array of commits OR an {error,repo} dict.
    return response.data as
      | Array<{
          sha: string;
          full_sha: string;
          message: string;
          author: string;
          date: string;
          html_url: string | null;
        }>
      | { error: string; repo: string };
  },

  createEntryFromCommit: async (
    buildId: number,
    commitSha: string,
    commitMessage: string,
    repo: string = 'shikkesora/torii-osu',
  ) => {
    const response = await api.post('/api/private/changelog/entries/from-commit', {
      build_id: buildId,
      commit_sha: commitSha,
      commit_message: commitMessage,
      repo,
    });
    return response.data;
  },

  // Teams
  getAllTeams: async () => {
    const response = await api.get('/api/private/admin/teams');
    return response.data;
  },

  updateTeam: async (teamId: number, teamData: FormData) => {
    // No explicit Content-Type - axios + the runtime derive
    // "multipart/form-data; boundary=…" automatically from the FormData
    // body. Hard-setting Content-Type to a bare "multipart/form-data"
    // suppresses that auto-derivation and leaves the boundary missing,
    // breaking the FastAPI parser before it reaches the route handler.
    // See teams.ts createTeam for the long-form rationale.
    const response = await api.patch(`/api/private/admin/teams/${teamId}`, teamData);
    return response.data;
  },

  deleteTeam: async (teamId: number) => {
    const response = await api.delete(`/api/private/admin/teams/${teamId}`);
    return response.data;
  },

  // Reports
  getReports: async (params?: { page?: number; per_page?: number; status?: string; search?: string }) => {
    const response = await api.get('/api/private/admin/reports', { params });
    return response.data;
  },

  resolveReport: async (reportId: number, resolution: { action: 'close' | 'ban' | 'warn'; notes?: string }) => {
    const response = await api.post(`/api/private/admin/reports/${reportId}/resolve`, resolution);
    return response.data;
  },

  // Beatmap Rank Requests
  getBeatmapRequests: async (params?: { page?: number; per_page?: number; status?: string }) => {
    const response = await api.get('/api/private/admin/beatmap-rank-requests', { params });
    return response.data;
  },

  approveBeatmapRequest: async (requestId: number) => {
    const response = await api.post(`/api/private/admin/beatmap-rank-requests/${requestId}/approve`);
    return response.data;
  },

  rejectBeatmapRequest: async (requestId: number, reason?: string) => {
    const response = await api.post(`/api/private/admin/beatmap-rank-requests/${requestId}/reject`, { reason });
    return response.data;
  },

  // Global announcements
  sendGlobalAnnouncement: async (payload: {
    title: string;
    message: string;
    severity: 'info' | 'warning' | 'error';
    also_send_pm: boolean;
    online_only: boolean;
    sender_username?: string;
    // When true the backend ALSO emits a synthetic UserAchievementUnlock
    // per recipient, which the Torii client renders via its medal-popup
    // overlay -- a much louder UX than the regular notifications drawer.
    show_popup?: boolean;
  }) => {
    const response = await api.post('/api/private/admin/global-announcement', payload);
    return response.data;
  },

  // Login audit
  getLoginLogs: async (params?: {
    page?: number;
    per_page?: number;
    search?: string;
    user_id?: number;
    login_success?: boolean;
    login_method?: string;
  }) => {
    const response = await api.get('/api/private/admin/login-logs', { params });
    return response.data;
  },

  getUnknownClientHashes: async (params?: {
    page?: number;
    per_page?: number;
    search?: string;
  }) => {
    const response = await api.get('/api/private/admin/client-hashes/unknown', { params });
    return response.data;
  },

  assignClientHash: async (payload: {
    client_hash: string;
    client_name: string;
    version?: string;
    os?: string;
    remove_from_unknown?: boolean;
  }) => {
    const response = await api.post('/api/private/admin/client-hashes/assign', payload);
    return response.data;
  },

  // Donations
  getDonations: async (params?: {
    status?: 'unmatched' | 'matched' | 'all';
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/api/private/admin/donations', { params });
    return response.data;
  },

  getDonationStats: async () => {
    const response = await api.get('/api/private/admin/donations/stats');
    return response.data;
  },

  matchDonation: async (donationId: number, payload: { username?: string; user_id?: number }) => {
    const response = await api.post(
      `/api/private/admin/donations/${donationId}/match`,
      payload,
    );
    return response.data;
  },

  // Anti-cheat
  getAnticheatAlerts: async (params?: {
    kind?: string;
    severity?: string;
    user_id?: number;
    score_id?: number;
    beatmap_id?: number;
    unresolved_only?: boolean;
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/api/private/admin/anticheat/alerts', { params });
    return response.data as {
      total: number;
      limit: number;
      offset: number;
      alerts: Array<{
        id: number;
        kind: string;
        severity: string;
        user_id: number | null;
        score_id: number | null;
        beatmap_id: number | null;
        title: string;
        body: string;
        payload: Record<string, unknown>;
        created_at: string | null;
        dispatched_at: string | null;
        resolved_at: string | null;
      }>;
    };
  },

  getAnticheatUserSummary: async (userId: number) => {
    const response = await api.get(`/api/private/admin/anticheat/users/${userId}/summary`);
    return response.data as {
      user_id: number;
      username: string;
      alert_counts: { total: number; unresolved: number };
      hwid: {
        known_hwids: string[];
        breakdown: Array<{ hwid: string; peer_count: number; peer_user_ids: number[] }>;
        correlated_account_count: number;
        correlated_user_ids: number[];
      };
    };
  },

  resetAnticheatAlerts: async (userId: number, kind?: string) => {
    const response = await api.post(
      `/api/private/admin/anticheat/users/${userId}/reset-alerts`,
      null,
      { params: kind ? { kind } : undefined },
    );
    return response.data as {
      user_id: number;
      kind: string | null;
      resolved_count: number;
      resolved_at: string;
    };
  },

  clearAnticheatUserHwid: async (userId: number) => {
    const response = await api.delete(`/api/private/admin/anticheat/users/${userId}/hwid`);
    return response.data as {
      user_id: number;
      cleared_hwids: string[];
      count: number;
    };
  },

  listAnticheatReplays: async (params?: {
    user_id?: number;
    beatmap_id?: number;
    gamemode?: number;
    verdict?: string;
    has_replay?: boolean;
    min_pp?: number;
    passed_only?: boolean;
    sort?: 'latest' | 'top_pp' | 'low_trust';
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/api/private/admin/anticheat/replays', { params });
    return response.data as {
      total: number;
      limit: number;
      offset: number;
      items: AnticheatReplayRow[];
    };
  },

  getAnticheatReplayDetail: async (scoreId: number) => {
    const response = await api.get(`/api/private/admin/anticheat/scores/${scoreId}/detail`);
    return response.data as AnticheatReplayDetail;
  },

  reanalyzeAnticheatScore: async (scoreId: number) => {
    const response = await api.post(`/api/private/admin/anticheat/scores/${scoreId}/reanalyze`);
    return response.data as AnticheatReanalyzeResult;
  },

  reanalyzeAnticheatBulk: async (params?: {
    user_id?: number;
    beatmap_id?: number;
    gamemode?: number;
    only_unanalyzed?: boolean;
    only_with_replay?: boolean;
    min_pp?: number;
    max_count?: number;
  }) => {
    const response = await api.post(
      '/api/private/admin/anticheat/reanalyze-bulk',
      null,
      { params },
    );
    return response.data as AnticheatBulkJob;
  },

  getAnticheatBulkJob: async (jobId: string) => {
    const response = await api.get(`/api/private/admin/anticheat/reanalyze-jobs/${jobId}`);
    return response.data as AnticheatBulkJob;
  },

  // Anti-cheat v2: Overview, Triage, Integrity, OTD/Peripherals, Multi-account & Dossier
  getAnticheatOverview: async () => {
    const response = await api.get('/api/private/admin/anticheat/overview');
    return response.data as AnticheatOverview;
  },

  getAnticheatTriage: async (params?: {
    category?: string;
    risk?: string;
    review_status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/api/private/admin/anticheat/triage', { params });
    return response.data as { total: number; items: AnticheatProfileRow[] };
  },

  setAnticheatReview: async (
    userId: number,
    payload: { review_status: 'open' | 'reviewed' | 'watching'; review_note?: string },
  ) => {
    const response = await api.post(`/api/private/admin/anticheat/users/${userId}/review`, payload);
    return response.data as {
      user_id: number;
      review_status: string;
      review_note: string | null;
      reviewed_by: number | null;
      reviewed_at: string | null;
    };
  },

  getAnticheatIntegrity: async (params?: {
    only_flagged?: boolean;
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/api/private/admin/anticheat/integrity', { params });
    return response.data as { total: number; items: AnticheatProfileRow[] };
  },

  getAnticheatOtd: async (params?: {
    search?: string;
    status_filter?: string;
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/api/private/admin/anticheat/otd', { params });
    return response.data as {
      total: number;
      items: AnticheatProfileRow[];
      top_filters: Array<{ name: string; count: number; status?: string }>;
      top_plugins: Array<{ name: string; count: number; status?: string }>;
      top_drivers?: Array<{ name: string; count: number }>;
    };
  },

  getAnticheatOtdCatalog: async () => {
    const response = await api.get('/api/private/admin/anticheat/otd/catalog');
    return response.data as {
      official_hashes_count?: number;
      dissected_samples_count?: number;
      items: OtdCatalogItem[];
    };
  },

  getAnticheatOtdSample: async (sha16: string) => {
    const response = await api.get(`/api/private/admin/anticheat/otd/samples/${encodeURIComponent(sha16)}`);
    return response.data as OtdDissectedSample;
  },

  dissectUploadedOtdDll: async (payload: { file_name: string; dll_b64: string }) => {
    const response = await api.post('/api/private/admin/anticheat/otd/samples/dissect', payload);
    return response.data as OtdDissectedSample;
  },

  redecompileAnticheatOtdSample: async (sha16: string) => {
    const response = await api.post(
      `/api/private/admin/anticheat/otd/samples/${encodeURIComponent(sha16)}/redecompile`,
    );
    return response.data as OtdDissectedSample;
  },

  syncOfficialOtdCatalog: async (fetchRemote = true) => {
    const response = await api.post('/api/private/admin/anticheat/otd/catalog/sync-official', null, {
      params: { fetch_remote: fetchRemote },
    });
    return response.data as {
      official_hashes_total: number;
      new_hashes_added: number;
      catalog_auto_approved: number;
      catalog_unlisted: number;
      profiles_recomputed: number;
    };
  },

  upsertAnticheatOtdCatalog: async (payload: {
    plugin_key: string;
    display_name?: string;
    sha256_prefix?: string | null;
    status: 'approved' | 'unknown' | 'suspicious' | 'banned';
    notes?: string;
  }) => {
    const response = await api.put('/api/private/admin/anticheat/otd/catalog', payload);
    return response.data as {
      plugin_key: string;
      status: string;
      profiles_recomputed: number;
    };
  },

  getAnticheatMultiAccount: async (params?: {
    only_banned_links?: boolean;
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/api/private/admin/anticheat/multi-account', { params });
    return response.data as { total: number; items: AnticheatProfileRow[] };
  },

  getAnticheatUserDossier: async (userId: number) => {
    const response = await api.get(`/api/private/admin/anticheat/users/${userId}/dossier`);
    return response.data as AnticheatUserDossier;
  },

  setAnticheatWatchRawHid: async (userId: number, watchRawHid: boolean) => {
    const response = await api.post(`/api/private/admin/anticheat/users/${userId}/watch-raw-hid`, {
      watch_raw_hid: watchRawHid,
    });
    return response.data as {
      user_id: number;
      watch_raw_hid: boolean;
      review_status: string;
    };
  },

  getScoreRawHidTrace: async (scoreId: number) => {
    const response = await api.get(`/api/private/admin/anticheat/scores/${scoreId}/raw-hid`);
    return response.data as AnticheatRawHidTraceResponse;
  },

  backfillAnticheatProfiles: async (limit = 500) => {
    const response = await api.post('/api/private/admin/anticheat/backfill-profiles', null, {
      params: { limit },
    });
    return response.data as {
      backfilled: number;
      users_with_missing_replays?: number;
      total_missing_replays?: number;
    };
  },

  backfillAnticheatNoReplays: async (days = 30) => {
    const response = await api.post('/api/private/admin/anticheat/backfill-no-replays', null, {
      params: { days },
    });
    return response.data as {
      users_with_missing_replays: number;
      total_missing_replays: number;
    };
  },

  // ─── Username change requests ──────────────────────────────────────
  // Renames are no longer instant: users submit a request and an admin
  // approves/rejects it here. Approval applies the rename server-side.
  listUsernameChangeRequests: async (params?: {
    status?: string;
    search?: string;
    page?: number;
    per_page?: number;
  }) => {
    const response = await api.get('/api/private/admin/username-change-requests', { params });
    return response.data as UsernameChangeRequestList;
  },

  approveUsernameChangeRequest: async (requestId: number) => {
    const response = await api.post(`/api/private/admin/username-change-requests/${requestId}/approve`);
    return response.data as UsernameChangeRequest;
  },

  rejectUsernameChangeRequest: async (requestId: number, reason?: string) => {
    const response = await api.post(
      `/api/private/admin/username-change-requests/${requestId}/reject`,
      { reason: reason ?? null },
    );
    return response.data as UsernameChangeRequest;
  },

  // ─── Previous usernames (profile "formerly known as") ──────────────
  // Admin-only edit of a user's stored previous usernames. The backend
  // invalidates the user's profile cache on every change.
  getUserPreviousUsernames: async (userId: number) => {
    const response = await api.get(`/api/private/admin/users/${userId}/previous-usernames`);
    return response.data as PreviousUsernamesResult;
  },

  removeUserPreviousUsernames: async (userId: number, names: string[]) => {
    const response = await api.post(
      `/api/private/admin/users/${userId}/previous-usernames/remove`,
      { names },
    );
    return response.data as PreviousUsernamesResult;
  },

  clearUserPreviousUsernames: async (userId: number) => {
    const response = await api.delete(`/api/private/admin/users/${userId}/previous-usernames`);
    return response.data as PreviousUsernamesResult;
  },

  // ─── NSFW profile media review ─────────────────────────────────────
  // Feed of avatar/banner uploads the user flagged NSFW. Admins monitor
  // the queue and revoke anything over the top (revoke resets the media
  // to the default and deletes the file).
  listProfileMediaReviews: async (params?: {
    status?: string;
    media_type?: string;
    page?: number;
    per_page?: number;
  }) => {
    const response = await api.get('/api/private/admin/profile-media-reviews', { params });
    return response.data as ProfileMediaReviewList;
  },

  revokeProfileMedia: async (reviewId: number) => {
    const response = await api.post(`/api/private/admin/profile-media-reviews/${reviewId}/revoke`);
    return response.data as ProfileMediaReview;
  },

  // Torii Polls
  getPolls: async (): Promise<{ polls: AdminPoll[] }> => {
    const response = await api.get('/api/private/admin/polls');
    return response.data;
  },

  createPoll: async (payload: AdminPollPayload): Promise<{ poll: AdminPoll }> => {
    const response = await api.post('/api/private/admin/polls', payload);
    return response.data;
  },

  updatePoll: async (pollId: number, payload: AdminPollPayload): Promise<{ poll: AdminPoll }> => {
    const response = await api.put(`/api/private/admin/polls/${pollId}`, payload);
    return response.data;
  },

  togglePoll: async (pollId: number): Promise<{ id: number; is_active: boolean }> => {
    const response = await api.post(`/api/private/admin/polls/${pollId}/toggle`);
    return response.data;
  },

  deletePoll: async (pollId: number): Promise<{ ok: boolean; id: number }> => {
    const response = await api.delete(`/api/private/admin/polls/${pollId}`);
    return response.data;
  },

  getPollResults: async (pollId: number): Promise<{ poll: AdminPoll; results: AdminPollResults }> => {
    const response = await api.get(`/api/private/admin/polls/${pollId}/results`);
    return response.data;
  },

  // Torii Unified Telemetry Hub
  getTelemetryOverview: async (params?: { days?: number; stream?: string }): Promise<AdminTelemetryOverview> => {
    const response = await api.get('/api/private/admin/telemetry/overview', { params });
    return response.data;
  },

  getTelemetryUx: async (params?: { days?: number; stream?: string }): Promise<AdminTelemetryUx> => {
    const response = await api.get('/api/private/admin/telemetry/ux', { params });
    return response.data;
  },

  getTelemetrySettings: async (params?: { days?: number; stream?: string }): Promise<AdminTelemetrySettings> => {
    const response = await api.get('/api/private/admin/telemetry/settings', { params });
    return response.data;
  },

  getTelemetryHiccups: async (params?: { days?: number }): Promise<AdminTelemetryHiccups> => {
    const response = await api.get('/api/private/admin/telemetry/hiccups', { params });
    return response.data;
  },

  getTelemetryServer: async (params?: { minutes?: number }): Promise<AdminTelemetryServer> => {
    const response = await api.get('/api/private/admin/telemetry/server', { params });
    return response.data;
  },
};

export type PollQuestionType = 'single_choice' | 'multi_choice' | 'scale' | 'stars' | 'yes_no' | 'text';
export type PollIconKey = 'poll' | 'server' | 'bolt' | 'heart' | 'star' | 'chart' | 'sparkles' | 'chat';

export type PollOptionColor = 'default' | 'gain' | 'cyan' | 'sky' | 'amber' | 'loss' | 'pink' | 'purple';
export type PollOnlineMode = 'active_online' | 'gameplay' | 'online_only';

export interface PollOption {
  id: string;
  label: string;
  icon?: string;
  color?: PollOptionColor | string;
}

export interface PollQuestion {
  id: string;
  type: PollQuestionType;
  prompt: string;
  required: boolean;
  options?: PollOption[];
  min_select?: number;
  max_select?: number;
  min?: number;
  max?: number;
  min_label?: string;
  max_label?: string;
  labels?: string[];
  yes_label?: string;
  no_label?: string;
  placeholder?: string;
  max_length?: number;
}

export interface AdminPollPayload {
  title: string;
  subtitle?: string;
  icon: PollIconKey;
  estimated_seconds: number;
  reward_points: number;
  questions: PollQuestion[];
  is_active: boolean;
  priority: number;
  min_playcount: number;
  min_online_hours: number;
  min_online_mode?: PollOnlineMode;
  starts_at?: string | null;
  ends_at?: string | null;
}

export interface AdminPoll extends AdminPollPayload {
  id: number;
  created_by: number | null;
  created_at: string | null;
  updated_at: string | null;
  response_count: number;
  total_points_awarded: number;
}

export interface AdminPollQuestionResult {
  id: string;
  type: PollQuestionType;
  prompt: string;
  answered: number;
  unanswered: number;
  options?: Array<{ id: string; label: string; count: number; pct: number }>;
  avg_selections?: number;
  min?: number;
  max?: number;
  min_label?: string;
  max_label?: string;
  mean?: number | null;
  median?: number | null;
  distribution?: Array<{ value: number; count: number; pct: number }>;
  yes_label?: string;
  no_label?: string;
  yes_count?: number;
  no_count?: number;
  yes_pct?: number;
  no_pct?: number;
  responses?: Array<{ response_id: number; user_id: number; username: string; value: string; submitted_at: string }>;
  total_text_responses?: number;
}

export interface AdminPollResults {
  total_responses: number;
  total_points_awarded: number;
  questions: AdminPollQuestionResult[];
}

export interface AnticheatAnalysisSummary {
  verdict: string;
  confidence: number;
  trust_factor_applied: number;
  detectors_fired: string[];
  replay_was_available: boolean;
  analyzer_version: string;
  error: string | null;
  analyzed_at: string | null;
}

export interface AnticheatReplayRow {
  score_id: number;
  user_id: number;
  username: string | null;
  beatmap_id: number | null;
  beatmap_title: string | null;
  gamemode: number;
  mods: Array<Record<string, unknown> | string>;
  pp: number;
  accuracy: number;
  max_combo: number;
  rank: string | null;
  passed: boolean;
  has_replay: boolean;
  ended_at: string | null;
  analysis: AnticheatAnalysisSummary | null;
}

export interface AnticheatReplayDetail {
  score: AnticheatReplayRow;
  analysis_full: (AnticheatAnalysisSummary & {
    reasons: Array<{
      detector: string;
      code: string;
      severity: string;
      evidence: Record<string, unknown>;
    }>;
    metrics: Record<string, unknown>;
  }) | null;
  siblings_same_map: Array<{
    score_id: number;
    pp: number;
    accuracy: number;
    max_combo: number;
    rank: string | null;
    passed: boolean;
    ended_at: string | null;
  }>;
  hwid: { known_hwids: string[] };
  alerts: Array<{
    id: number;
    kind: string;
    severity: string;
    title: string;
    body: string;
    created_at: string | null;
  }>;
}

export interface AnticheatReanalyzeResult extends Partial<AnticheatAnalysisSummary> {
  score_id: number;
  reasons?: Array<{
    detector: string;
    code: string;
    severity: string;
    evidence: Record<string, unknown>;
  }>;
  metrics?: Record<string, unknown>;
}

export interface AnticheatBulkJob {
  id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  total: number;
  processed: number;
  errors: number;
  started_at: string;
  finished_at: string | null;
  error?: string;
  filters: Record<string, unknown>;
}

export interface TelemetryBucketItem {
  value: string;
  count: number;
  percent: number;
}

export interface TelemetryBoolStat {
  enabled: number;
  total: number;
  percent: number;
}

export interface AdminTelemetryOverview {
  window_days: number;
  stream: string | null;
  generated_at: string;
  kpis: {
    settings_installs: number;
    ux_installs: number;
    ux_total_events: number;
    ux_total_sessions: number;
    song_select_installs: number;
    mod_select_installs: number;
    mod_swipe_rate_pct: number;
    store_click_rate_pct: number;
    hiccups_count: number;
    hiccups_devices: number;
    hiccups_max_ms: number;
    dau_24h: number;
    wau_7d: number;
    mau_30d: number;
    scores_24h: number;
    scores_window: number;
    polls_active: number;
    polls_responses: number;
    http_requests_60m: number;
    http_error_5xx_pct: number;
    http_p50_ms: number | null;
    http_p95_ms: number | null;
    http_p99_ms: number | null;
  };
  daily_scores: Array<{ date: string; scores: number; players: number }>;
}

export interface AdminTelemetryUxSongControl {
  event_key: string;
  label: string;
  group: string;
  unique_installs: number;
  total_count: number;
  sessions_count: number;
  pct_of_ss: number;
  pct_of_active: number;
  clicks_per_user: number;
  tier: string;
  last_seen_at: string | null;
}

export interface AdminTelemetryUxPrefixItem {
  event_key: string;
  slug: string;
  unique_installs: number;
  total_count: number;
  sessions_count: number;
  pct: number;
  pct_of_opens?: number;
  clicks_per_user: number;
}

export interface AdminTelemetryUx {
  window_days: number;
  stream: string | null;
  generated_at: string;
  denominators: {
    active_installs: number;
    total_events: number;
    song_select_installs: number;
    mod_select_installs: number;
    mod_swipers: number;
    store_openers: number;
  };
  versions: TelemetryBucketItem[];
  song_select: {
    controls: AdminTelemetryUxSongControl[];
    cut_candidates: AdminTelemetryUxSongControl[];
    sort_modes: AdminTelemetryUxPrefixItem[];
    group_modes: AdminTelemetryUxPrefixItem[];
    lb_scopes: AdminTelemetryUxPrefixItem[];
    lb_sorts: AdminTelemetryUxPrefixItem[];
    options_items: AdminTelemetryUxPrefixItem[];
    modern_vs_classic: {
      modern_installs: number;
      classic_installs: number;
      modern_enters: number;
      classic_enters: number;
    };
  };
  mod_select: {
    funnel: Array<{
      step: string;
      label: string;
      installs: number;
      total_count: number;
      pct_of_opens: number;
      pct_of_prev: number;
    }>;
    top_mods: AdminTelemetryUxPrefixItem[];
    after_scroll_mods: AdminTelemetryUxPrefixItem[];
    columns: AdminTelemetryUxPrefixItem[];
    controls: Array<{
      event_key: string;
      label: string;
      unique_installs: number;
      total_count: number;
      pct_of_opens: number;
    }>;
  };
  toolbar: {
    buttons: Array<{
      event_key: string;
      label: string;
      unique_installs: number;
      total_count: number;
      pct_of_active: number;
      clicks_per_user: number;
    }>;
    rulesets: AdminTelemetryUxPrefixItem[];
  };
  store: {
    funnel: Array<{
      step: string;
      label: string;
      installs: number;
      total_count: number;
      pct_of_active: number;
    }>;
    tabs: AdminTelemetryUxPrefixItem[];
    redeem_clicks: { installs: number; total_count: number };
  };
  raw_events: Array<{
    event_key: string;
    unique_installs: number;
    total_count: number;
    sessions_count: number;
    pct_of_active: number;
    clicks_per_user: number;
    last_seen_at: string | null;
  }>;
}

export interface AdminTelemetrySettings {
  window_days: number;
  stream: string | null;
  total_installs: number;
  by_stream: TelemetryBucketItem[];
  by_platform: TelemetryBucketItem[];
  by_version: TelemetryBucketItem[];
  by_ui_theme: TelemetryBucketItem[];
  by_renderer: TelemetryBucketItem[];
  by_audio_mode: TelemetryBucketItem[];
  booleans: Record<string, TelemetryBoolStat>;
  enums: Record<string, TelemetryBucketItem[]>;
  numerics?: Record<string, TelemetryBucketItem[]>;
}

export interface AdminTelemetryHiccups {
  window_days: number;
  generated_at: string;
  summary: {
    total_reports: number;
    unique_devices: number;
    avg_ms: number;
    p50_ms: number;
    p95_ms: number;
    max_ms: number;
    gen2_gc_pct: number;
  };
  severity_buckets: Array<{ label: string; count: number; percent: number }>;
  by_cause: Array<{ value: string; count: number; percent: number; devices: number; avg_ms: number; max_ms: number }>;
  by_screen: Array<{ value: string; count: number; percent: number; devices: number; avg_ms: number; max_ms: number }>;
  by_version: Array<{ value: string; count: number; percent: number; devices: number; avg_ms: number; max_ms: number }>;
  by_platform: Array<{ value: string; count: number; percent: number; devices: number; avg_ms: number; max_ms: number }>;
  recent_worst: Array<{
    frame_ms: number;
    likely_cause: string;
    screen: string;
    version: string;
    platform: string;
    gen2_delta: number;
    memory_mb: number;
    captured_at: string | null;
  }>;
}

export interface AdminTelemetryServer {
  window_minutes: number;
  minutes_present: number;
  generated_at: string;
  totals: {
    requests: number;
    rps_avg: number;
    avg_ms: number;
    error_5xx_rate_pct: number;
    error_4xx_rate_pct: number;
    p50_ms: number | null;
    p95_ms: number | null;
    p99_ms: number | null;
    status_classes: {
      '2xx': number;
      '3xx': number;
      '4xx': number;
      '5xx': number;
      '429': number;
    };
  };
  series: Array<{
    minute_ts: number;
    label: string;
    total: number;
    rps: number;
    err_5xx: number;
    err_4xx: number;
    err_429: number;
    p50_ms: number | null;
    p95_ms: number | null;
    p99_ms: number | null;
  }>;
  top_error_routes: Array<{
    route: string;
    code: string;
    status: number;
    component: string;
    severity: string;
    count: number;
    max_ms: number;
    last_seen: string | null;
  }>;
  recent_errors: Array<Record<string, unknown>>;
}

export interface AnticheatTopNoReplayUser {
  user_id: number;
  username: string;
  no_replay_count: number;
  local_missing_replay_count: number;
  recovered_replay_count: number;
  risk_level: string;
}

export interface AnticheatNoReplayDetail {
  score_id: number;
  beatmap_id: number | null;
  gamemode: string;
  total_score: number;
  max_combo: number;
  accuracy: number;
  mods: string[];
  ended_at: string | null;
  local_missing: boolean;
  local_reason?: string | null;
  local_checks?: number;
}

export interface AnticheatOverview {
  total_profiles: number;
  open_triage: number;
  by_risk: {
    critical: number;
    suspicious: number;
    review: number;
    clean: number;
  };
  integrity_flagged: number;
  otd_users: number;
  otd_flagged: number;
  multi_account_flagged: number;
  no_replay_flagged?: number;
  local_missing_flagged?: number;
  top_no_replay_users?: AnticheatTopNoReplayUser[];
  authguard_verified: number;
  watching_raw_hid?: number;
  raw_hid_scores?: number;
  open_alerts: number;
  replay_critical: number;
  replay_suspicious: number;
  platforms: Record<string, number>;
}

export interface AnticheatOtdPlugin {
  name: string;
  hash: string | null;
  key: string;
  status: 'approved' | 'unknown' | 'suspicious' | 'banned' | string;
  notes: string | null;
  is_official_otd?: boolean;
  hash_mismatch?: boolean;
  has_sample?: boolean;
  sample_threat_level?: string | null;
  capability_flags?: string[];
  dissect_summary?: string | null;
}

export interface AnticheatOtdFilterDetail {
  name: string;
  full_path: string;
  source: 'builtin' | 'external_plugin' | 'unknown_source' | string;
  plugin_dll: string | null;
  plugin_hash: string | null;
  plugin_status?: 'approved' | 'unknown' | 'suspicious' | 'banned' | string;
  is_official_otd?: boolean;
  live_unsaved?: boolean;
  settings: Array<{ property: string; value: string }>;
}

export interface AnticheatDetectedDriver {
  id: string;
  name: string;
  process: string;
  exe_hash: string | null;
  config_summary: string | null;
  suspicious: boolean;
}

export interface AnticheatHidDevice {
  vid_pid: string;
  name: string;
  kind: string;
  usage_page: string;
  virtual_or_suspicious: boolean;
}

export interface AnticheatRawHidScoreSummary {
  score_id: number;
  beatmap_id: number | null;
  has_tablet_correlation: boolean;
  primary_vid_pid: string | null;
  raw_source?: string | null;
  live_otd_filters?: AnticheatOtdFilterDetail[];
  raw_sample_count: number;
  paired_sample_count: number;
  estimated_latency_ms: number;
  affine_r2: number;
  affine_rms_px: number;
  max_deviation_px: number;
  target_pull_score: number;
  lateral_pull_score: number;
  synthetic_mouse_ratio: number;
  hit_window_synthetic_ratio: number;
  distinct_pointer_handles: number;
  intermittent_synthetic: boolean;
  has_trace: boolean;
  created_at: string | null;
}

export interface AnticheatRawHidTraceResponse extends AnticheatRawHidScoreSummary {
  user_id: number;
  trace: {
    version: number;
    has_correlation: boolean;
    intermittent_synthetic: boolean;
    point_count: number;
    hit_count: number;
    points: Array<[number, number, number, number, number]>;
    hits: Array<[number, number, number]>;
  } | null;
}

export interface AnticheatPeerUser {
  id: number;
  username: string;
  country_code?: string | null;
  is_restricted: boolean;
}

export interface AnticheatProfileRow {
  user_id: number;
  username: string;
  country_code: string | null;
  is_restricted: boolean;
  platform: string | null;
  tablet_model: string | null;
  tablet_area: string | null;
  display_hz: number | null;
  audio_offset_ms: number | null;
  active_driver?: string | null;
  otd_output_mode?: string | null;
  otd_daemon_hash?: string | null;
  otd_version?: string | null;
  otd_settings_source?: string | null;
  otd_filters: string[];
  otd_filter_details?: AnticheatOtdFilterDetail[];
  otd_plugins: AnticheatOtdPlugin[];
  detected_drivers?: AnticheatDetectedDriver[];
  hid_devices?: AnticheatHidDevice[];
  watch_raw_hid?: boolean;
  integrity_signals: string[];
  authguard_verified: boolean;
  authguard_signals: number;
  authguard_trap_flags: number;
  authguard_hook_classes: number[];
  authguard_hw_slots: Record<string, string>;
  hw_evasion_score: number;
  hw_evasion_verdict: string;
  correlated_user_ids: number[];
  banned_peer_ids: number[];
  correlated_users?: AnticheatPeerUser[];
  banned_peers?: AnticheatPeerUser[];
  no_replay_count?: number;
  recovered_replay_count?: number;
  local_missing_replay_count?: number;
  no_replay_details?: AnticheatNoReplayDetail[];
  risk_level: 'clean' | 'review' | 'suspicious' | 'critical' | string;
  risk_tags: string[];
  review_status: 'open' | 'reviewed' | 'watching' | string;
  review_note: string | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  last_seen_at: string | null;
}

export interface OtdCatalogItem {
  id: number;
  plugin_key: string;
  display_name: string;
  sha256_prefix: string | null;
  status: 'approved' | 'unknown' | 'suspicious' | 'banned';
  is_official_otd?: boolean;
  hash_mismatch?: boolean;
  has_sample?: boolean;
  sample_threat_level?: string | null;
  capability_flags?: string[];
  dissect_summary?: string | null;
  notes: string | null;
  user_count: number;
  updated_at: string | null;
}

export interface OtdDissectedSample {
  sha256_prefix: string;
  sha256_full: string;
  file_name: string;
  file_size: number;
  machine: string | null;
  uploaded_by_user_id: number | null;
  is_managed_dotnet: boolean;
  assembly_name: string | null;
  assembly_version: string | null;
  threat_level: 'clean' | 'review' | 'suspicious' | 'critical' | string;
  pipeline_positions: string[];
  plugin_classes: Array<{
    full_name: string;
    base_type: string | null;
    plugin_name: string | null;
    methods: string[];
    properties: string[];
  }>;
  capability_flags: string[];
  suspicious_imports: string[];
  referenced_types: string[];
  user_strings: string[];
  summary: string | null;
  decompiled_csharp: string | null;
  has_binary: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface AnticheatUserDossier {
  user: AnticheatPeerUser;
  profile: AnticheatProfileRow | null;
  hardware: {
    hwids: string[];
    hwid_v2s: string[];
    device_tokens: string[];
  };
  recent_analyses: Array<{
    score_id: number;
    verdict: string;
    confidence: number;
    trust_factor_applied: number;
    detectors_fired: string[];
    reasons: Array<Record<string, unknown>>;
    replay_was_available: boolean;
    analyzed_at: string | null;
  }>;
  recent_raw_hid_scores?: AnticheatRawHidScoreSummary[];
  recent_alerts: Array<{
    id: number;
    kind: string;
    severity: string;
    score_id: number | null;
    title: string;
    body: string;
    created_at: string | null;
    resolved_at: string | null;
  }>;
}
