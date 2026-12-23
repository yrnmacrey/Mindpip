import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Lock,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { DEVELOPER_EMAIL } from '../../types/mindpip';
import type { CommunityProfile } from '../../types/community';
import {
  deleteCommunityProfileForAdmin,
  formatRelativeTime,
  listAllCommunityProfilesForAdmin,
  toMs,
} from '../../lib/communityService';
import { smartFuzzySearch } from '../../lib/fuzzySearch';
import { TraderAvatar } from './CommunityShared';

type ActivityFilter = 'all' | 'active_now' | 'today' | 'public' | 'private';

const FIFTEEN_MIN_MS = 15 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function getActivityMs(p: CommunityProfile): number {
  return toMs(p.lastActiveAt || p.updatedAt || p.createdAt);
}

function getActivityStatus(p: CommunityProfile): { label: string; isNow: boolean; isToday: boolean } {
  const ms = getActivityMs(p);
  if (!ms) return { label: 'No activity yet', isNow: false, isToday: false };
  const diff = Date.now() - ms;
  const isNow = diff <= FIFTEEN_MIN_MS;
  const isToday = diff <= ONE_DAY_MS;
  if (isNow) return { label: 'Active now', isNow: true, isToday: true };
  return { label: `Active ${formatRelativeTime(ms)} ago`, isNow: false, isToday };
}

export function AdminActiveUsersPanel({
  onSelectTrader,
  compact = false,
}: {
  onSelectTrader?: (trader: CommunityProfile) => void;
  compact?: boolean;
}) {
  const { user, isDeveloper } = useApp();
  const strictOwnerVerified = Boolean(
    isDeveloper &&
      user &&
      user.emailVerified &&
      (user.email || '').trim().toLowerCase() === DEVELOPER_EMAIL.toLowerCase()
  );

  const [profiles, setProfiles] = useState<CommunityProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [query, setQuery] = useState('');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!strictOwnerVerified) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listAllCommunityProfilesForAdmin(250);
      setProfiles(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load community users. Ensure you are signed in with the verified owner account.'
      );
    } finally {
      setLoading(false);
    }
  }, [strictOwnerVerified]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const stats = useMemo(() => {
    let activeNow = 0;
    let activeToday = 0;
    let pub = 0;
    let priv = 0;
    for (const p of profiles) {
      const s = getActivityStatus(p);
      if (s.isNow) activeNow += 1;
      if (s.isToday) activeToday += 1;
      if (p.visibility === 'private') priv += 1;
      else pub += 1;
    }
    return { total: profiles.length, activeNow, activeToday, pub, priv };
  }, [profiles]);

  const filteredByTab = useMemo(() => {
    return profiles.filter((p) => {
      const s = getActivityStatus(p);
      if (filter === 'active_now') return s.isNow;
      if (filter === 'today') return s.isToday;
      if (filter === 'public') return p.visibility === 'public';
      if (filter === 'private') return p.visibility === 'private';
      return true;
    });
  }, [profiles, filter]);

  const searchOutcome = useMemo(() => {
    if (!query.trim()) return null;
    return smartFuzzySearch(
      query,
      filteredByTab,
      (p) => [p.username, p.displayName, p.tradingStyle, ...(p.favoriteInstruments || [])],
      6
    );
  }, [query, filteredByTab]);

  const visibleList = useMemo(() => {
    if (!searchOutcome) return filteredByTab;
    return searchOutcome.all.map((entry) => entry.item);
  }, [searchOutcome, filteredByTab]);

  if (!strictOwnerVerified) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="max-w-sm w-full mp-surface border mp-border rounded-2xl p-6 text-center space-y-2">
          <Shield className="w-6 h-6 mp-red mx-auto" />
          <h3 className="text-sm font-semibold mp-text">Owner access only</h3>
          <p className="text-xs mp-muted leading-relaxed">
            The active Community users directory is restricted exclusively to the verified developer account.
          </p>
        </div>
      </div>
    );
  }

  const handleDelete = async (p: CommunityProfile) => {
    try {
      await deleteCommunityProfileForAdmin(p.ownerId, p.usernameLower);
      setProfiles((prev) => prev.filter((item) => item.ownerId !== p.ownerId));
      setConfirmDeleteUid(null);
      setNotice(`Removed @${p.username} from Community.`);
      window.setTimeout(() => setNotice(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete user profile.');
    }
  };

  return (
    <div className={compact ? 'p-4 md:p-6 max-w-5xl mx-auto space-y-5' : 'space-y-5'}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] mp-green">
            <Lock className="w-3 h-3" /> Owner-only directory
          </div>
          <h2 className="text-lg font-semibold tracking-tight mp-text">Active Community Users</h2>
          <p className="text-xs mp-muted">
            Visible exclusively to <span className="font-mono mp-text">{user?.email}</span>. Private journal entries and emails remain isolated.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadUsers()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl mp-surface border mp-border text-xs font-medium mp-text hover:mp-surface-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Clean unboxed summary metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mp-surface border mp-border rounded-2xl p-4">
        <div>
          <div className="text-[11px] mp-faint">Total users</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-text">{stats.total}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">Active now (15m)</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-green">{stats.activeNow}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">Active today</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-text">{stats.activeToday}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">Public</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-text">{stats.pub}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">Private</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-muted">{stats.priv}</div>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="space-y-2.5">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 mp-muted absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by @username, name, style, or pair (typo-tolerant)…"
            className="w-full pl-9 pr-9 py-2.5 rounded-xl mp-surface border mp-border text-xs mp-text placeholder:mp-faint focus:outline-none focus:ring-1 focus:ring-emerald-600/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-full mp-muted hover:mp-text absolute right-2.5 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `All (${stats.total})`],
              ['active_now', `Active now (${stats.activeNow})`],
              ['today', `Today (${stats.activeToday})`],
              ['public', `Public (${stats.pub})`],
              ['private', `Private (${stats.priv})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1 rounded-full text-xs cursor-pointer transition-colors ${
                filter === id
                  ? 'mp-green-bg mp-green-border border font-medium'
                  : 'mp-surface-2 mp-muted hover:mp-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {searchOutcome?.didAutoCorrect && searchOutcome.bestSuggestionLabel && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl mp-surface-2 text-xs mp-muted">
            <Sparkles className="w-3.5 h-3.5 mp-green shrink-0" />
            <span>
              No exact match for &ldquo;{query.trim()}&rdquo;. Showing closest suggestion:{' '}
              <button
                type="button"
                onClick={() => setQuery(searchOutcome.bestSuggestionLabel || '')}
                className="font-semibold mp-green hover:underline cursor-pointer"
              >
                {searchOutcome.bestSuggestionLabel}
              </button>
            </span>
          </div>
        )}
      </div>

      {notice && (
        <div className="px-3.5 py-2 rounded-xl mp-green-bg mp-green-border border text-xs">
          {notice}
        </div>
      )}

      {error && (
        <div className="px-3.5 py-2.5 rounded-xl mp-red-bg text-xs">{error}</div>
      )}

      {/* Directory List */}
      <div className="mp-surface border mp-border rounded-2xl divide-y mp-border-subtle overflow-hidden">
        {loading && profiles.length === 0 ? (
          <div className="p-8 text-center text-xs mp-muted">Loading community users…</div>
        ) : visibleList.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <Users className="w-6 h-6 mp-faint mx-auto" />
            <p className="text-xs mp-muted">
              {query.trim()
                ? 'No matching community profiles found.'
                : 'No users match this filter yet.'}
            </p>
          </div>
        ) : (
          visibleList.map((p) => {
            const status = getActivityStatus(p);
            return (
              <div
                key={p.ownerId}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:mp-surface-2/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <TraderAvatar
                    displayName={p.displayName}
                    avatarUrl={p.avatarUrl}
                    preset={p.avatarPreset}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[13px] font-semibold mp-text truncate">
                        {p.displayName}
                      </span>
                      <span className="text-xs font-mono mp-muted">@{p.username}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] mp-faint">
                        {p.visibility === 'private' ? (
                          <>
                            <Lock className="w-3 h-3" /> Private
                          </>
                        ) : (
                          <>
                            <Globe className="w-3 h-3" /> Public
                          </>
                        )}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mp-muted mt-0.5">
                      <span className={status.isNow ? 'mp-green font-medium' : 'mp-muted'}>
                        {status.label}
                      </span>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span>{p.tradingStyle || 'Trader'}</span>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span className="font-mono tabular-nums">
                        {p.postsCount || 0} posts · {p.friendsCount || 0} friends · {p.followersCount || 0} followers
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onSelectTrader && (
                    <button
                      type="button"
                      onClick={() => onSelectTrader(p)}
                      className="px-2.5 py-1.5 rounded-lg mp-surface-2 text-[11px] font-medium mp-text hover:mp-green transition-colors cursor-pointer"
                    >
                      Inspect
                    </button>
                  )}
                  {confirmDeleteUid === p.ownerId ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg mp-red-bg text-[11px]">
                      <button
                        type="button"
                        onClick={() => void handleDelete(p)}
                        className="font-semibold hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUid(null)}
                        className="opacity-75 cursor-pointer"
                      >
                        No
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteUid(p.ownerId)}
                      className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-red-bg cursor-pointer transition-colors"
                      title={`Remove @${p.username}`}
                      aria-label={`Remove @${p.username}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
