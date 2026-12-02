import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { adminAPI } from '../../utils/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const AdminUsers = lazy(() => import('./AdminUsers'));
const AdminBeatmapBlacklist = lazy(() => import('./AdminBeatmapBlacklist'));
const AdminBeatmap = lazy(() => import('./AdminBeatmap'));
const AdminBadges = lazy(() => import('./AdminBadges'));
const AdminTeams = lazy(() => import('./AdminTeams'));
const AdminDailyChallenges = lazy(() => import('./AdminDailyChallenges'));
const AdminAnnouncements = lazy(() => import('./AdminAnnouncements'));
const AdminPolls = lazy(() => import('./AdminPolls'));
const AdminLoginAudit = lazy(() => import('./AdminLoginAudit'));
const AdminDonations = lazy(() => import('./AdminDonations'));
const AdminMatchmaking = lazy(() => import('./AdminMatchmaking'));
const AdminMaintenance = lazy(() => import('./AdminMaintenance'));
const AdminChangelogEditor = lazy(() => import('./AdminChangelogEditor'));
const AdminAnticheat = lazy(() => import('./AdminAnticheat'));
const AdminNameChanges = lazy(() => import('./AdminNameChanges'));
const AdminMediaReview = lazy(() => import('./AdminMediaReview'));
const AdminTelemetry = lazy(() => import('./AdminTelemetry'));


type AdminTab =
  | 'users'
  | 'beatmaps'
  | 'beatmap-list'
  | 'badges'
  | 'teams'
  | 'daily-challenges'
  | 'matchmaking'
  | 'announcements'
  | 'polls'
  | 'login-audit'
  | 'name-changes'
  | 'media-review'
  | 'anticheat'
  | 'donations'
  | 'maintenance'
  | 'changelog'
  | 'telemetry';

interface AdminStats {
  total_users: number;
  online_users: number;
  total_pp: number;
  total_plays: number;
  total_scores: number;
  total_beatmaps: number;
  blacklisted_beatmaps: number;
  performance_server_status: 'online' | 'offline';
  api_server_status: 'online' | 'offline';
}

// One of the sidebar sections is currently gated to a single owner id
// while it's being tested. Once it's stable this restriction goes away.
const SECTION_OWNER_ID = 3;

const AdminPanel: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  const canSeeOwnerSection = user?.id === SECTION_OWNER_ID;

  useEffect(() => {
    // El permiso lo decide RequireAdmin en la ruta: si llegamos hasta aca, es
    // porque sos admin. Antes se chequeaba aca adentro con un navigate('/'), y
    // en una carga fria user todavia era null aunque fueras admin, asi que el
    // panel se auto-expulsaba a la portada antes de que llegara la respuesta.
    // Por eso entrar por link nunca funcionaba y por boton siempre si.

    const loadStats = async () => {
      try {
        const statsData = await adminAPI.getStats();
        setStats(statsData);
      } catch (error) {
        console.error('Failed to load admin stats:', error);
        toast.error('Failed to load statistics');
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, []);

  return (
    <main className="max-w-7xl mx-auto px-0 md:px-4 lg:px-6 py-4 md:py-6">
      {/* Statistics Dashboard - Similar to UserProfileLayout header */}
      <div className="glass relative rounded-2xl mb-6 overflow-visible">
        <div className="relative z-10 px-4 md:px-6 py-3 md:py-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="torii-section-bar" />
            <div className="text-base md:text-lg font-bold">Admin Panel</div>
          </div>
        </div>

        <div className="px-3 md:px-6 py-4 md:py-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-osu-pink"></div>
            </div>
          ) : stats ? (
            <div className="space-y-6">
              {/* Server Status Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`flex items-center justify-between p-4 rounded-lg border ${stats.api_server_status === 'online' ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-900/30' : 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-900/30'}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${stats.api_server_status === 'online' ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]'}`}></div>
                    <span className="font-semibold text-foreground">API Server</span>
                  </div>
                  <span className={`text-sm font-bold uppercase ${stats.api_server_status === 'online' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                    {stats.api_server_status}
                  </span>
                </div>
                <div className={`flex items-center justify-between p-4 rounded-lg border ${stats.performance_server_status === 'online' ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-900/30' : 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-900/30'}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${stats.performance_server_status === 'online' ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]'}`}></div>
                    <span className="font-semibold text-foreground">Performance Server</span>
                  </div>
                  <span className={`text-sm font-bold uppercase ${stats.performance_server_status === 'online' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                    {stats.performance_server_status}
                  </span>
                </div>
              </div>

              {/* Main Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Registered Users */}
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wider">Registered Users</p>
                  <p className="text-2xl font-bold text-blue-900 dark:text-blue-100 mt-1">
                    {stats.total_users.toLocaleString()}
                  </p>
                </div>

                {/* Online Users */}
                <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-4 border border-emerald-200 dark:border-emerald-800">
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Online Users</p>
                  <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-100 mt-1">
                    {stats.online_users.toLocaleString()}
                  </p>
                </div>

                {/* Total PP */}
                <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800">
                  <p className="text-xs font-medium text-purple-600 dark:text-purple-400 uppercase tracking-wider">Total PP</p>
                  <p className="text-2xl font-bold text-purple-900 dark:text-purple-100 mt-1">
                    {Math.round(stats.total_pp).toLocaleString()}
                  </p>
                </div>

                {/* Total Plays */}
                <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-4 border border-orange-200 dark:border-orange-800">
                  <p className="text-xs font-medium text-orange-600 dark:text-orange-400 uppercase tracking-wider">Total Plays</p>
                  <p className="text-2xl font-bold text-orange-900 dark:text-orange-100 mt-1">
                    {stats.total_plays.toLocaleString()}
                  </p>
                </div>

                {/* Total Scores */}
                <div className="bg-rose-50 dark:bg-rose-900/20 rounded-lg p-4 border border-rose-200 dark:border-rose-800">
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400 uppercase tracking-wider">Total Scores</p>
                  <p className="text-2xl font-bold text-rose-900 dark:text-rose-100 mt-1">
                    {stats.total_scores.toLocaleString()}
                  </p>
                </div>

                {/* Listed Beatmaps */}
                <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-lg p-4 border border-indigo-200 dark:border-indigo-800">
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Listed Beatmaps</p>
                  <p className="text-2xl font-bold text-indigo-900 dark:text-indigo-100 mt-1">
                    {stats.total_beatmaps.toLocaleString()}
                  </p>
                </div>

                {/* Blacklisted Beatmaps */}
                <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-4 border border-amber-200 dark:border-amber-800">
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400 uppercase tracking-wider">Blacklisted Beatmaps</p>
                  <p className="text-2xl font-bold text-amber-900 dark:text-amber-100 mt-1">
                    {stats.blacklisted_beatmaps.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Main Content with Side Panel - Following UserProfileLayout pattern */}
      <div className="relative z-0 flex flex-col lg:flex-row items-start gap-5">
          {/* Side Panel Navigation - Similar to UserProfileLayout sidebar */}
          <div className="lg:w-60 w-full flex-shrink-0">
            <div className="glass rounded-2xl overflow-visible">
              <div className="px-3 md:px-6 py-3 md:py-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <span className="torii-section-bar" />
                  <div className="text-base md:text-lg font-bold">Navigation</div>
                </div>
              </div>
              <nav className="px-3 md:px-5 py-3 md:py-4 space-y-1.5">
                <button
                  onClick={() => setActiveTab('users')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'users'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                    <span>Users</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('beatmaps')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'beatmaps'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                    <span>Beatmap Blacklist</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('beatmap-list')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'beatmap-list'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                    </svg>
                    <span>Beatmaps</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('badges')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'badges'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                    <span>Badges</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('teams')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'teams'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <span>Teams</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('daily-challenges')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'daily-challenges'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span>Daily Challenges</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('matchmaking')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'matchmaking'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Trophy glyph — matches the public matchmaking page hero. */}
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 00-2 2v2a4 4 0 004 4h1m11-8a2 2 0 012 2v2a4 4 0 01-4 4h-1m-6 0v3m0 0a3 3 0 003 3h0a3 3 0 003-3m-6 0a3 3 0 01-3-3v-3m6 6h.01M9 13V7a3 3 0 016 0v6" />
                    </svg>
                    <span>Matchmaking Pools</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('announcements')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'announcements'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5l-7 7h4v7h6v-7h4l-7-7z" />
                    </svg>
                    <span>Announcements</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('login-audit')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'login-audit'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6M7 4h10a2 2 0 012 2v12a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2z" />
                    </svg>
                    <span>Login Audit</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('name-changes')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'name-changes'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Tag/pencil glyph — identity edits awaiting review. */}
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>Name Changes</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('media-review')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'media-review'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Eye glyph — manual review feed for flagged media. */}
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    <span>NSFW Review</span>
                  </div>
                </button>

                {canSeeOwnerSection && (
                <button
                  onClick={() => setActiveTab('anticheat')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'anticheat'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Shield-check glyph — security/review section. */}
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M12 3l8 4v5c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V7l8-4z M9 12l2 2 4-4" />
                    </svg>
                    <span>Anti-cheat</span>
                  </div>
                </button>
                )}

                <button
                  onClick={() => setActiveTab('donations')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'donations'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Filled-heart glyph mirrors the supporter heart in the
                        public navbar so the affordance reads as "donations"
                        without a label change. */}
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 21s-7.5-4.6-9.5-9.6C1.4 8.5 3.6 5 7 5c2 0 3.7 1 5 2.7C13.3 6 15 5 17 5c3.4 0 5.6 3.5 4.5 6.4C19.5 16.4 12 21 12 21z"/>
                    </svg>
                    <span>Donations</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('maintenance')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'maintenance'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Wrench glyph — operational tool, distinct from
                        the donation/users icons so the row is scannable. */}
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M22.7 19.3l-7.7-7.7c.7-1.9.3-4.1-1.2-5.6-1.6-1.6-4-2-6-1.1l3.6 3.6-2.8 2.8L4.9 7.7C4 9.7 4.4 12.1 6 13.7c1.5 1.5 3.7 1.9 5.6 1.2l7.7 7.7c.4.4 1 .4 1.4 0l2-2c.4-.4.4-1 0-1.3z"/>
                    </svg>
                    <span>Maintenance</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('changelog')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'changelog'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Document/text-list glyph — natural fit for a
                        changelog (versioned notes / release entries). */}
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9h8m-8 4h6"/>
                    </svg>
                    <span>Changelog</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('polls')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'polls'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    <span>Polls</span>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('telemetry')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-torii/40 ${
                    activeTab === 'telemetry'
                      ? 'bg-torii/10 text-torii font-medium'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 13h4l3-9 4 18 3-9h4" />
                    </svg>
                    <span>Telemetry</span>
                  </div>
                </button>
              </nav>
            </div>
          </div>

          {/* Content Area - Following UserProfileLayout card pattern */}
          <div className="flex-1 min-w-0 w-full">
            <div className="glass rounded-2xl overflow-visible">
              <div className="px-3 md:px-6 py-3 md:py-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <span className="torii-section-bar" />
                  <div className="text-base md:text-lg font-bold">
                    {activeTab === 'users' && 'User Management'}
                    {activeTab === 'beatmaps' && 'Beatmap Blacklist'}
                    {activeTab === 'beatmap-list' && 'Beatmap Management'}
                    {activeTab === 'badges' && 'Badge Management'}
                    {activeTab === 'teams' && 'Team Management'}
                    {activeTab === 'daily-challenges' && 'Daily Challenge Management'}
                    {activeTab === 'matchmaking' && 'Matchmaking Pool Management'}
                    {activeTab === 'announcements' && 'Global Announcements'}
                    {activeTab === 'polls' && 'In-Game Polls & Surveys'}
                    {activeTab === 'login-audit' && 'Login Audit & Client Hashes'}
                    {activeTab === 'name-changes' && 'Username Change Requests'}
                    {activeTab === 'media-review' && 'NSFW Media Review'}
                    {activeTab === 'anticheat' && canSeeOwnerSection && 'Anti-cheat Review'}
                    {activeTab === 'donations' && 'Donations'}
                    {activeTab === 'maintenance' && 'Maintenance Mode'}
                    {activeTab === 'changelog' && 'Changelog Editor'}
                    {activeTab === 'telemetry' && 'Telemetry Hub'}
                  </div>
                </div>
              </div>
              <div className="px-3 md:px-6 py-4 md:py-6">
                <Suspense
                  fallback={
                    <div className="flex items-center justify-center py-12">
                      <LoadingSpinner size="lg" />
                    </div>
                  }
                >
                  {activeTab === 'users' && <AdminUsers />}
                  {activeTab === 'beatmaps' && <AdminBeatmapBlacklist />}
                  {activeTab === 'beatmap-list' && <AdminBeatmap />}
                  {activeTab === 'badges' && <AdminBadges />}
                  {activeTab === 'teams' && <AdminTeams />}
                  {activeTab === 'daily-challenges' && <AdminDailyChallenges />}
                  {activeTab === 'matchmaking' && <AdminMatchmaking />}
                  {activeTab === 'announcements' && <AdminAnnouncements />}
                  {activeTab === 'polls' && <AdminPolls />}
                  {activeTab === 'login-audit' && <AdminLoginAudit />}
                  {activeTab === 'name-changes' && <AdminNameChanges />}
                  {activeTab === 'media-review' && <AdminMediaReview />}
                  {activeTab === 'anticheat' && canSeeOwnerSection && <AdminAnticheat />}
                  {activeTab === 'donations' && <AdminDonations />}
                  {activeTab === 'maintenance' && <AdminMaintenance />}
                  {activeTab === 'changelog' && <AdminChangelogEditor />}
                  {activeTab === 'telemetry' && <AdminTelemetry />}
                </Suspense>
              </div>
            </div>
          </div>
      </div>
    </main>
  );
};

export default AdminPanel;


