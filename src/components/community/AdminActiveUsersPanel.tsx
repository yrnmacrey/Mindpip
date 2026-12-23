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
  subscribeAllCommunityProfilesForAdmin,
  subscribeAllUsernamesForAdmin,
  subscribeUserDirectoryForAdmin,
  toMs,
  type UserDirectoryEntry,
  type UsernameReservation,
} from '../../lib/communityService';
import { smartFuzzySearch } from '../../lib/fuzzySearch';
import { TraderAvatar } from './CommunityShared';

type ActivityFilter = 'all' | 'online' | 'today' | 'community' | 'no_handle' | 'private';

const ONLINE_MS = 5 * 60 * 1000;
const RECENT_MS = 30 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

interface MergedMember {
  uid: string;
  displayName: string;
  email?: string;
  username?: string;
  usernameLower?: string;
  avatarUrl?: string;
  avatarPreset?: string;
  tradingStyle?: string;
  favoriteInstruments: string[];
  visibility: 'public' | 'private' | 'none';
  hasCommunityProfile: boolean;
  lastActiveMs: number;
  lastView?: string;
  postsCount: number;
  friendsCount: number;
  followersCount: number;
  profile?: CommunityProfile;
}

function getPresenceStatus(ms: number): {
  label: string;
  isOnline: boolean;
  isRecent: boolean;
  isToday: boolean;
} {
  if (!ms) {
    return { label: 'No recent activity', isOnline: false, isRecent: false, isToday: false };
  }
  const diff = Math.max(0, Date.now() - ms);
  const isOnline = diff <= ONLINE_MS;
  const isRecent = diff <= RECENT_MS;
  const isToday = diff <= ONE_DAY_MS;
  if (isOnline) return { label: 'Online now', isOnline: true, isRecent: true, isToday: true };
  if (isRecent) return { label: `Active ${formatRelativeTime(ms)} ago`, isOnline: false, isRecent: true, isToday: true };
  return { label: `Last seen ${formatRelativeTime(ms)} ago`, isOnline: false, isRecent: false, isToday };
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
  const [directory, setDirectory] = useState<UserDirectoryEntry[]>([]);
  const [reservations, setReservations] = useState<UsernameReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [query, setQuery] = useState('');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const recordErr = useCallback((key: string, err?: Error) => {
    setErrors((prev) => {
      if (!err) {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: err.message };
    });
  }, []);

  // Real-time owner-only listeners across Community profiles, signed-in user directory, and @usernames
  useEffect(() => {
    if (!strictOwnerVerified) return;
    setLoading(true);
    let profilesLoaded = false;
    let dirLoaded = false;

    const markLoaded = () => {
      if (profilesLoaded || dirLoaded) setLoading(false);
    };

    const unsubProfiles = subscribeAllCommunityProfilesForAdmin(
      (list) => {
        profilesLoaded = true;
        setProfiles(list);
        recordErr('profiles');
        markLoaded();
      },
      (err) => {
        profilesLoaded = true;
        recordErr('profiles', err);
        markLoaded();
      },
      250
    );

    const unsubDir = subscribeUserDirectoryForAdmin(
      (list) => {
        dirLoaded = true;
        setDirectory(list);
        recordErr('directory');
        markLoaded();
      },
      (err) => {
        dirLoaded = true;
        recordErr('directory', err);
        markLoaded();
      },
      250
    );

    const unsubHandles = subscribeAllUsernamesForAdmin(
      (list) => {
        setReservations(list);
        recordErr('usernames');
      },
      (err) => {
        recordErr('usernames', err);
      },
      250
    );

    // Refresh relative timestamps ("Online now" / "5m ago") every 30s
    const timer = window.setInterval(() => setTick((t) => t + 1), 30000);

    return () => {
      unsubProfiles();
      unsubDir();
      unsubHandles();
      window.clearInterval(timer);
    };
  }, [strictOwnerVerified, recordErr]);

  const manualRefresh = async () => {
    if (!strictOwnerVerified) return;
    setLoading(true);
    try {
      const list = await listAllCommunityProfilesForAdmin(250);
      setProfiles(list);
      recordErr('profiles');
    } catch (err) {
      recordErr('profiles', err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
      setTick((t) => t + 1);
    }
  };

  // Merge all three owner-readable sources by UID so nobody is ever missed
  const members = useMemo<MergedMember[]>(() => {
    const map = new Map<string, MergedMember>();

    for (const p of profiles) {
      map.set(p.ownerId, {
        uid: p.ownerId,
        displayName: p.displayName || p.username,
        username: p.username,
        usernameLower: p.usernameLower,
        avatarUrl: p.avatarUrl,
        avatarPreset: p.avatarPreset,
        tradingStyle: p.tradingStyle,
        favoriteInstruments: p.favoriteInstruments || [],
        visibility: p.visibility,
        hasCommunityProfile: true,
        lastActiveMs: toMs(p.lastActiveAt || p.updatedAt || p.createdAt),
        postsCount: p.postsCount || 0,
        friendsCount: p.friendsCount || 0,
        followersCount: p.followersCount || 0,
        profile: p,
      });
    }

    for (const d of directory) {
      const dirMs = toMs(d.lastSeenAt || d.updatedAt);
      const existing = map.get(d.uid);
      if (existing) {
        existing.email = d.email || existing.email;
        existing.lastView = d.lastView || existing.lastView;
        existing.lastActiveMs = Math.max(existing.lastActiveMs, dirMs);
        if (!existing.avatarUrl && d.photoURL) existing.avatarUrl = d.photoURL;
        if (!existing.username && d.username) {
          existing.username = d.username;
          existing.usernameLower = d.username.toLowerCase();
        }
      } else {
        map.set(d.uid, {
          uid: d.uid,
          displayName: d.displayName || d.email?.split('@')[0] || 'Trader',
          email: d.email,
          username: d.username,
          usernameLower: d.username?.toLowerCase(),
          avatarUrl: d.photoURL,
          favoriteInstruments: [],
          visibility: d.communityVisibility || 'none',
          hasCommunityProfile: Boolean(d.hasCommunityProfile),
          lastActiveMs: dirMs,
          lastView: d.lastView,
          postsCount: 0,
          friendsCount: 0,
          followersCount: 0,
        });
      }
    }

    for (const r of reservations) {
      const existing = map.get(r.ownerId);
      if (existing) {
        if (!existing.username) {
          existing.username = r.username;
          existing.usernameLower = r.usernameLower;
        }
      } else {
        map.set(r.ownerId, {
          uid: r.ownerId,
          displayName: r.username,
          username: r.username,
          usernameLower: r.usernameLower,
          favoriteInstruments: [],
          visibility: 'private',
          hasCommunityProfile: false,
          lastActiveMs: toMs(r.createdAt),
          postsCount: 0,
          friendsCount: 0,
          followersCount: 0,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.lastActiveMs - a.lastActiveMs);
  }, [profiles, directory, reservations]);

  const stats = useMemo(() => {
    let online = 0;
    let today = 0;
    let community = 0;
    let noHandle = 0;
    let priv = 0;
    for (const m of members) {
      const s = getPresenceStatus(m.lastActiveMs);
      if (s.isOnline) online += 1;
      if (s.isToday) today += 1;
      if (m.hasCommunityProfile) community += 1;
      else noHandle += 1;
      if (m.visibility === 'private') priv += 1;
    }
    return { total: members.length, online, today, community, noHandle, priv };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, tick]);

  const filteredByTab = useMemo(() => {
    return members.filter((m) => {
      const s = getPresenceStatus(m.lastActiveMs);
      if (filter === 'online') return s.isOnline;
      if (filter === 'today') return s.isToday;
      if (filter === 'community') return m.hasCommunityProfile;
      if (filter === 'no_handle') return !m.hasCommunityProfile;
      if (filter === 'private') return m.visibility === 'private';
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, filter, tick]);

  const searchOutcome = useMemo(() => {
    if (!query.trim()) return null;
    return smartFuzzySearch(
      query,
      filteredByTab,
      (m) => [
        m.username || '',
        m.usernameLower || '',
        m.displayName,
        m.email || '',
        m.tradingStyle || '',
        ...m.favoriteInstruments,
      ],
      6
    );
  }, [query, filteredByTab]);

  const visibleList = useMemo(() => {
    if (!searchOutcome) return filteredByTab;
    return searchOutcome.all.map((entry) => entry.item);
  }, [searchOutcome, filteredByTab]);

  const activeErrorList = Object.entries(errors);

  if (!strictOwnerVerified) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="max-w-sm w-full mp-surface border mp-border rounded-2xl p-6 text-center space-y-2">
          <Shield className="w-6 h-6 mp-red mx-auto" />
          <h3 className="text-sm font-semibold mp-text">Owner access only</h3>
          <p className="text-xs mp-muted leading-relaxed">
            The active members directory is restricted exclusively to the verified developer account.
          </p>
        </div>
      </div>
    );
  }

  const handleDelete = async (m: MergedMember) => {
    try {
      await deleteCommunityProfileForAdmin(m.uid, m.usernameLower);
      setProfiles((prev) => prev.filter((item) => item.ownerId !== m.uid));
      setReservations((prev) => prev.filter((item) => item.ownerId !== m.uid));
      setConfirmDeleteUid(null);
      setNotice(`Removed ${m.username ? `@${m.username}` : m.displayName} from Community.`);
      window.setTimeout(() => setNotice(null), 3000);
    } catch (err) {
      recordErr('delete', err instanceof Error ? err : new Error(String(err)));
    }
  };

  return (
    <div className={compact ? 'p-4 md:p-6 max-w-5xl mx-auto space-y-5' : 'space-y-5'}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] mp-green">
            <Lock className="w-3 h-3" /> Owner-only live directory
          </div>
          <h2 className="text-lg font-semibold tracking-tight mp-text">Active Members &amp; Accounts</h2>
          <p className="text-xs mp-muted">
            Live view exclusively for <span className="font-mono mp-text">{user?.email}</span> across Community profiles and signed-in accounts.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void manualRefresh()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl mp-surface border mp-border text-xs font-medium mp-text hover:mp-surface-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 mp-surface border mp-border rounded-2xl p-4">
        <div>
          <div className="text-[11px] mp-faint">Total accounts</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-text">{stats.total}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">Online now (5m)</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-green">{stats.online}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">Active today</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-text">{stats.today}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">With @handle</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-text">{stats.community}</div>
        </div>
        <div>
          <div className="text-[11px] mp-faint">No handle yet</div>
          <div className="text-xl font-semibold font-mono tabular-nums mp-muted">{stats.noHandle}</div>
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
            placeholder="Search by @username, name, email, style, or pair (typo-tolerant)…"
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
              ['online', `Online (${stats.online})`],
              ['today', `Today (${stats.today})`],
              ['community', `With @handle (${stats.community})`],
              ['no_handle', `No handle (${stats.noHandle})`],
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

      {activeErrorList.length > 0 && (
        <div className="px-3.5 py-2.5 rounded-xl mp-red-bg text-xs space-y-1">
          {activeErrorList.map(([key, msg]) => (
            <div key={key}>
              <strong className="uppercase font-mono">{key}:</strong> {msg}
            </div>
          ))}
        </div>
      )}

      {/* Directory List */}
      <div className="mp-surface border mp-border rounded-2xl divide-y mp-border-subtle overflow-hidden">
        {loading && members.length === 0 ? (
          <div className="p-8 text-center text-xs mp-muted">Loading live accounts…</div>
        ) : visibleList.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <Users className="w-6 h-6 mp-faint mx-auto" />
            <p className="text-xs mp-muted">
              {query.trim()
                ? 'No matching accounts found.'
                : filter === 'online'
                ? 'No other members are online right now. Members appear live as soon as they open TradeMind.'
                : 'No accounts match this filter yet.'}
            </p>
          </div>
        ) : (
          visibleList.map((m) => {
            const status = getPresenceStatus(m.lastActiveMs);
            const isMe = m.uid === user?.uid;
            return (
              <div
                key={m.uid}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:mp-surface-2/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <TraderAvatar
                    displayName={m.displayName}
                    avatarUrl={m.avatarUrl}
                    preset={m.avatarPreset}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[13px] font-semibold mp-text truncate">
                        {m.displayName}
                      </span>
                      {isMe && (
                        <span className="text-[10px] font-mono mp-green">You</span>
                      )}
                      {m.username ? (
                        <span className="text-xs font-mono mp-muted">@{m.username}</span>
                      ) : (
                        <span className="text-[11px] mp-faint italic">No @handle yet</span>
                      )}
                      {m.visibility === 'private' && (
                        <span className="inline-flex items-center gap-1 text-[11px] mp-faint">
                          <Lock className="w-3 h-3" /> Private
                        </span>
                      )}
                      {m.visibility === 'public' && (
                        <span className="inline-flex items-center gap-1 text-[11px] mp-faint">
                          <Globe className="w-3 h-3" /> Public
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mp-muted mt-0.5">
                      <span className={status.isOnline ? 'mp-green font-semibold' : status.isRecent ? 'mp-text' : 'mp-muted'}>
                        {status.label}
                      </span>
                      {m.email && (
                        <>
                          <span aria-hidden="true" className="opacity-40">·</span>
                          <span className="font-mono mp-faint truncate">{m.email}</span>
                        </>
                      )}
                      {m.lastView && (
                        <>
                          <span aria-hidden="true" className="opacity-40">·</span>
                          <span className="capitalize">in {m.lastView}</span>
                        </>
                      )}
                      {m.hasCommunityProfile && (
                        <>
                          <span aria-hidden="true" className="opacity-40">·</span>
                          <span className="font-mono tabular-nums">
                            {m.postsCount} posts · {m.friendsCount} friends · {m.followersCount} followers
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onSelectTrader && m.profile && (
                    <button
                      type="button"
                      onClick={() => onSelectTrader(m.profile!)}
                      className="px-2.5 py-1.5 rounded-lg mp-surface-2 text-[11px] font-medium mp-text hover:mp-green transition-colors cursor-pointer"
                    >
                      Inspect
                    </button>
                  )}
                  {m.hasCommunityProfile && !isMe && (
                    confirmDeleteUid === m.uid ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg mp-red-bg text-[11px]">
                        <button
                          type="button"
                          onClick={() => void handleDelete(m)}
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
                        onClick={() => setConfirmDeleteUid(m.uid)}
                        className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-red-bg cursor-pointer transition-colors"
                        title={`Remove ${m.username ? `@${m.username}` : m.displayName}`}
                        aria-label={`Remove ${m.username ? `@${m.username}` : m.displayName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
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
