import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Flag,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  BlockEdge,
  CommunityPost,
  CommunityProfile,
  FollowEdge,
  FriendRequest,
  Friendship,
} from '../../types/community';
import {
  acceptFriendRequest,
  blockUser,
  cancelFriendRequest,
  declineFriendRequest,
  findTraderByExactUsername,
  followTrader,
  formatRelativeTime,
  listPostsByAuthor,
  removeFriend,
  sendFriendRequest,
  unblockUser,
  unfollowTrader,
} from '../../lib/communityService';
import { smartFuzzySearch } from '../../lib/fuzzySearch';
import { useTraderDirectory } from '../../lib/useTraderDirectory';
import { ReportModal, TraderAvatar } from './CommunityShared';

export function TraderCard({
  trader,
  myProfile,
  isFollowing,
  isFriend,
  hasOutgoingReq,
  hasIncomingReq,
  isBlocked,
  onOpenProfile,
  onMessage,
  onStatusChanged,
}: {
  trader: CommunityProfile;
  myProfile: CommunityProfile;
  isFollowing: boolean;
  isFriend: boolean;
  hasOutgoingReq: boolean;
  hasIncomingReq: boolean;
  isBlocked: boolean;
  onOpenProfile: (trader: CommunityProfile) => void;
  onMessage?: (uid: string, username: string, displayName: string) => void;
  onStatusChanged?: (msg: string) => void;
}) {
  const isMe = trader.ownerId === myProfile.ownerId;
  const [busy, setBusy] = useState(false);

  const handleFollow = async () => {
    setBusy(true);
    try {
      if (isFollowing) {
        await unfollowTrader(myProfile.ownerId, trader.ownerId);
        onStatusChanged?.(`Unfollowed @${trader.username}`);
      } else {
        await followTrader(myProfile, trader);
        onStatusChanged?.(`Following @${trader.username}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddFriend = async () => {
    setBusy(true);
    try {
      await sendFriendRequest(myProfile, trader);
      onStatusChanged?.(`Friend request sent to @${trader.username}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mp-surface border mp-border rounded-2xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenProfile(trader)}
          className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
        >
          <TraderAvatar
            displayName={trader.displayName}
            avatarUrl={trader.avatarUrl}
            preset={trader.avatarPreset}
            size="lg"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold mp-text truncate">{trader.displayName}</div>
            <div className="text-xs mp-muted truncate">@{trader.username}</div>
            <div className="text-[11px] mp-faint mt-0.5 truncate">{trader.tradingStyle}</div>
          </div>
        </button>

        {isMe && (
          <span className="text-[10px] px-2 py-0.5 rounded-md border mp-border mp-surface-2 mp-muted shrink-0">
            You
          </span>
        )}
      </div>

      {trader.bio && <p className="text-xs mp-muted line-clamp-2 leading-relaxed">{trader.bio}</p>}

      {trader.favoriteInstruments.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {trader.favoriteInstruments.slice(0, 5).map((inst) => (
            <span
              key={inst}
              className="text-[10px] px-1.5 py-0.5 rounded-md border mp-border mp-surface-2 mp-muted"
            >
              {inst}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-4 text-[11px] mp-muted">
        <span><strong className="mp-text">{trader.postsCount || 0}</strong> posts</span>
        <span><strong className="mp-text">{trader.followersCount || 0}</strong> followers</span>
        <span><strong className="mp-text">{trader.friendsCount || 0}</strong> friends</span>
      </div>

      {!isMe && !isBlocked && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={handleFollow}
            className={`px-3 py-1.5 rounded-xl border text-xs cursor-pointer transition-colors ${
              isFollowing
                ? 'mp-border mp-surface-2 mp-text'
                : 'mp-green-bg mp-green-border font-semibold'
            }`}
          >
            {isFollowing ? 'Following' : 'Follow'}
          </button>

          {isFriend ? (
            <button
              type="button"
              onClick={() => onMessage?.(trader.ownerId, trader.username, trader.displayName)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" /> Message
            </button>
          ) : hasOutgoingReq ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted">
              <UserCheck className="w-3.5 h-3.5" /> Requested
            </span>
          ) : hasIncomingReq ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs">
              Respond in Friends
            </span>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleAddFriend}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text hover:mp-green cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add friend
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ExploreTradersTab({
  myProfile,
  following,
  friendships,
  incomingReqs,
  outgoingReqs,
  blocked,
  onStartMessage,
  onViewProfile,
  isAdmin = false,
}: {
  myProfile: CommunityProfile;
  following: FollowEdge[];
  friendships: Friendship[];
  incomingReqs: FriendRequest[];
  outgoingReqs: FriendRequest[];
  blocked: BlockEdge[];
  onStartMessage: (uid: string, username: string, displayName: string) => void;
  onViewProfile: (trader: CommunityProfile) => void;
  isAdmin?: boolean;
}) {
  const [searchInput, setSearchInput] = useState('');
  const [exactMatch, setExactMatch] = useState<CommunityProfile | null>(null);
  const [checkingExact, setCheckingExact] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const {
    traders,
    emailByUid,
    loading: loadingTraders,
    error: loadError,
    retry: retryTraders,
  } = useTraderDirectory(isAdmin);

  const followingSet = new Set(following.map((f) => f.followeeId));
  const friendSet = new Set<string>();
  friendships.forEach((f) => f.memberIds.forEach((id) => id !== myProfile.ownerId && friendSet.add(id)));
  const outSet = new Set(outgoingReqs.map((r) => r.toUid));
  const inSet = new Set(incomingReqs.map((r) => r.fromUid));
  const blockedSet = new Set(blocked.map((b) => b.blockedUid));

  // Background exact / normalized lookup for private handles not yet in the live pool
  useEffect(() => {
    const cleaned = searchInput.trim().replace(/^@+/, '');
    if (cleaned.length < 3) {
      setExactMatch(null);
      setCheckingExact(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setCheckingExact(true);
      try {
        const hit = await findTraderByExactUsername(cleaned);
        if (active) setExactMatch(hit);
      } catch {
        if (active) setExactMatch(null);
      } finally {
        if (active) setCheckingExact(false);
      }
    }, 260);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  // Instant synchronous typo-tolerant search across live pool + exact hit
  const searchOutcome = (() => {
    const cleaned = searchInput.trim();
    if (!cleaned) return null;
    const map = new Map<string, CommunityProfile>();
    for (const t of traders) map.set(t.ownerId, t);
    if (exactMatch && !map.has(exactMatch.ownerId)) map.set(exactMatch.ownerId, exactMatch);
    return smartFuzzySearch(
      cleaned,
      Array.from(map.values()),
      (t) => [
        t.username,
        t.usernameLower,
        t.displayName,
        isAdmin ? emailByUid[t.ownerId] || '' : '',
        t.tradingStyle,
        ...(t.favoriteInstruments || []),
      ],
      10
    );
  })();

  const searching = checkingExact || (loadingTraders && traders.length === 0);

  const runSmartSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim().replace(/^@+/, '');
    if (!cleaned) {
      retryTraders();
      return;
    }
    setCheckingExact(true);
    try {
      const hit = await findTraderByExactUsername(cleaned);
      setExactMatch(hit);
    } finally {
      setCheckingExact(false);
    }
  };

  const announce = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 2600);
  };

  const visibleMatches = (searchOutcome?.all || []).filter(
    (entry) => !blockedSet.has(entry.item.ownerId)
  );

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
      <div className="mp-surface border mp-border rounded-2xl p-4 space-y-3">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold mp-text">Find traders</h2>
          <p className="text-xs mp-muted">
            Search by @username, name, or pair — typos are automatically detected with closest suggestions.
          </p>
        </div>
        <form onSubmit={runSmartSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 mp-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search @username, name, or pair…"
              className="w-full pl-9 pr-8 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none focus:ring-1 focus:ring-emerald-600/40"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="p-1 rounded-full mp-muted hover:mp-text absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-4 py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {searching ? 'Searching…' : 'Search'}
          </button>
        </form>
        {loadError && (
          <div className="px-3 py-2 rounded-xl mp-red-bg text-xs flex items-center justify-between gap-2">
            <span>{loadError}</span>
            <button type="button" onClick={retryTraders} className="font-semibold underline cursor-pointer">
              Retry
            </button>
          </div>
        )}
        {statusMsg && <p className="text-xs mp-green">{statusMsg}</p>}

        {searchOutcome?.didAutoCorrect && searchOutcome.suggestions[0] && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl mp-surface-2 text-xs mp-muted">
            <Sparkles className="w-3.5 h-3.5 mp-green shrink-0" />
            <span>Did you mean</span>
            {searchOutcome.suggestions.slice(0, 3).map((s) => (
              <button
                key={s.item.ownerId}
                type="button"
                onClick={() => setSearchInput(`@${s.item.username}`)}
                className="font-semibold mp-green hover:underline cursor-pointer"
              >
                @{s.item.username}
              </button>
            ))}
            <span>?</span>
          </div>
        )}

        {searchInput.trim() && !searching && searchOutcome && visibleMatches.length === 0 && (
          <p className="text-xs mp-muted">
            No close match found for &ldquo;{searchInput.trim()}&rdquo; across {traders.length} loaded account{traders.length === 1 ? '' : 's'}. Check the spelling or try a shorter name.
          </p>
        )}

        {visibleMatches.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {visibleMatches.map(({ item }) => (
              <TraderCard
                key={item.ownerId}
                trader={item}
                myProfile={myProfile}
                isFollowing={followingSet.has(item.ownerId)}
                isFriend={friendSet.has(item.ownerId)}
                hasOutgoingReq={outSet.has(item.ownerId)}
                hasIncomingReq={inSet.has(item.ownerId)}
                isBlocked={false}
                onOpenProfile={onViewProfile}
                onMessage={onStartMessage}
                onStatusChanged={announce}
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider mp-muted">
            {isAdmin ? 'All community traders (owner view)' : 'Discover public traders'}
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-[11px] mp-faint">
              {traders.filter((t) => !blockedSet.has(t.ownerId)).length} profiles
            </span>
            <button
              type="button"
              disabled={loadingTraders}
              onClick={retryTraders}
              className="p-1 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer disabled:opacity-50"
              title="Refresh traders"
              aria-label="Refresh traders"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTraders ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        {loadingTraders && traders.length === 0 ? (
          <div className="mp-surface border mp-border rounded-2xl p-8 text-center text-xs mp-muted">
            Loading traders…
          </div>
        ) : traders.filter((t) => !blockedSet.has(t.ownerId)).length === 0 ? (
          <div className="mp-surface border mp-border rounded-2xl p-8 text-center text-xs mp-muted">
            No {isAdmin ? '' : 'public '}profiles found yet. Share your @username so friends can connect with you!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {traders
              .filter((t) => !blockedSet.has(t.ownerId))
              .map((t) => (
                <TraderCard
                  key={t.ownerId}
                  trader={t}
                  myProfile={myProfile}
                  isFollowing={followingSet.has(t.ownerId)}
                  isFriend={friendSet.has(t.ownerId)}
                  hasOutgoingReq={outSet.has(t.ownerId)}
                  hasIncomingReq={inSet.has(t.ownerId)}
                  isBlocked={false}
                  onOpenProfile={onViewProfile}
                  onMessage={onStartMessage}
                  onStatusChanged={announce}
                />
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function FriendsTab({
  myProfile,
  friendships,
  incomingReqs,
  outgoingReqs,
  blocked,
  onStartMessage,
  onInviteToSession,
}: {
  myProfile: CommunityProfile;
  friendships: Friendship[];
  incomingReqs: FriendRequest[];
  outgoingReqs: FriendRequest[];
  blocked: BlockEdge[];
  onStartMessage: (uid: string, username: string, displayName: string) => void;
  onInviteToSession: (friendUid: string) => void;
}) {
  const [reportTarget, setReportTarget] = useState<{ uid: string; username: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-6">
      {notice && (
        <div className="mp-green-bg mp-green-border border rounded-xl px-3.5 py-2 text-xs">{notice}</div>
      )}

      {/* Incoming */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider mp-muted">
          Incoming Requests ({incomingReqs.length})
        </h3>
        {incomingReqs.length === 0 ? (
          <div className="mp-surface border mp-border rounded-2xl p-4 text-xs mp-muted">
            No pending friend requests right now.
          </div>
        ) : (
          <div className="space-y-2">
            {incomingReqs.map((r) => (
              <div
                key={r.id}
                className="mp-surface border mp-border rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <TraderAvatar displayName={r.fromDisplayName} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold mp-text">{r.fromDisplayName}</div>
                    <div className="text-[11px] mp-muted">@{r.fromUsername}</div>
                    {r.note && <p className="text-[11px] mp-faint mt-0.5">{r.note}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await acceptFriendRequest(r, myProfile);
                      flash(`You and @${r.fromUsername} are now friends!`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await declineFriendRequest(r.id);
                      flash(`Declined request from @${r.fromUsername}`);
                    }}
                    className="px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Friends list */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider mp-muted">
          Friends ({friendships.length})
        </h3>
        {friendships.length === 0 ? (
          <div className="mp-surface border mp-border rounded-2xl p-6 text-center space-y-1">
            <Users className="w-6 h-6 mp-faint mx-auto" />
            <p className="text-xs mp-muted">No friends connected yet. Search exact @usernames in Explore.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {friendships.map((f) => {
              const friendUid = f.memberIds.find((id) => id !== myProfile.ownerId) || '';
              const friendUsername = f.memberUsernames[friendUid] || 'trader';
              const friendName = f.memberDisplayNames[friendUid] || friendUsername;
              return (
                <div
                  key={f.id}
                  className="mp-surface border mp-border rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TraderAvatar displayName={friendName} />
                    <div>
                      <div className="text-xs font-semibold mp-text">{friendName}</div>
                      <div className="text-[11px] mp-muted">@{friendUsername}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onStartMessage(friendUid, friendUsername, friendName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Message
                    </button>
                    <button
                      type="button"
                      onClick={() => onInviteToSession(friendUid)}
                      className="px-2.5 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text cursor-pointer"
                    >
                      Session
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeFriend(f.id, myProfile.ownerId, friendUid);
                        flash(`Removed @${friendUsername} from friends.`);
                      }}
                      className="p-1.5 rounded-lg mp-muted hover:mp-red cursor-pointer"
                      title="Remove friend"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await blockUser(myProfile.ownerId, friendUid, friendUsername);
                        flash(`Blocked @${friendUsername}.`);
                      }}
                      className="p-1.5 rounded-lg mp-muted hover:mp-red cursor-pointer"
                      title="Block user"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTarget({ uid: friendUid, username: friendUsername })}
                      className="p-1.5 rounded-lg mp-muted hover:mp-red cursor-pointer"
                      title="Report user"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Outgoing */}
      {outgoingReqs.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider mp-muted">
            Outgoing Requests ({outgoingReqs.length})
          </h3>
          <div className="space-y-2">
            {outgoingReqs.map((r) => (
              <div
                key={r.id}
                className="mp-surface border mp-border rounded-2xl p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-semibold mp-text">{r.toDisplayName}</span>{' '}
                  <span className="mp-muted">@{r.toUsername}</span>
                  <span className="ml-2 text-[11px] mp-faint">· {formatRelativeTime(r.createdAt)}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await cancelFriendRequest(r.id);
                    flash(`Cancelled request to @${r.toUsername}`);
                  }}
                  className="px-2.5 py-1 rounded-lg border mp-border text-[11px] mp-muted hover:mp-red cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Blocked */}
      {blocked.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider mp-muted">
            Blocked Users ({blocked.length})
          </h3>
          <div className="space-y-2">
            {blocked.map((b) => (
              <div
                key={b.blockedUid}
                className="mp-surface border mp-border rounded-2xl p-3 flex items-center justify-between text-xs"
              >
                <span className="mp-muted">@{b.blockedUsername}</span>
                <button
                  type="button"
                  onClick={() => unblockUser(myProfile.ownerId, b.blockedUid)}
                  className="px-2.5 py-1 rounded-lg border mp-border text-[11px] mp-green cursor-pointer"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {reportTarget && (
        <ReportModal
          reporterId={myProfile.ownerId}
          reporterUsername={myProfile.username}
          targetType="user"
          targetId={reportTarget.uid}
          targetLabel={`@${reportTarget.username}`}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}

export function PublicProfileModal({
  trader,
  myProfile,
  isFollowing,
  isFriend,
  onClose,
  onMessage,
}: {
  trader: CommunityProfile;
  myProfile: CommunityProfile;
  isFollowing: boolean;
  isFriend: boolean;
  onClose: () => void;
  onMessage: (uid: string, username: string, displayName: string) => void;
}) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [followingNow, setFollowingNow] = useState(isFollowing);
  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    listPostsByAuthor(trader.ownerId)
      .then((list) => setPosts(list.filter((p) => p.visibility === 'public' || p.authorId === myProfile.ownerId || isFriend)))
      .catch(() => {});
  }, [trader.ownerId, myProfile.ownerId, isFriend]);

  const toggleFollow = async () => {
    if (followingNow) {
      await unfollowTrader(myProfile.ownerId, trader.ownerId);
      setFollowingNow(false);
    } else {
      await followTrader(myProfile, trader);
      setFollowingNow(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 mp-backdrop-enter" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto mp-surface border mp-border rounded-2xl p-5 mp-shadow mp-panel-enter space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <TraderAvatar
              displayName={trader.displayName}
              avatarUrl={trader.avatarUrl}
              preset={trader.avatarPreset}
              size="xl"
            />
            <div>
              <h3 className="text-base font-semibold mp-text">{trader.displayName}</h3>
              <div className="text-xs mp-muted">@{trader.username}</div>
              <div className="text-[11px] mp-faint mt-0.5">{trader.tradingStyle}</div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {trader.bio && <p className="text-xs mp-text leading-relaxed">{trader.bio}</p>}

        <div className="flex items-center gap-5 text-xs mp-muted">
          <span><strong className="mp-text">{trader.postsCount || 0}</strong> Posts</span>
          <span><strong className="mp-text">{trader.followersCount || 0}</strong> Followers</span>
          <span><strong className="mp-text">{trader.followingCount || 0}</strong> Following</span>
          <span><strong className="mp-text">{trader.friendsCount || 0}</strong> Friends</span>
        </div>

        {trader.favoriteInstruments.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {trader.favoriteInstruments.map((inst) => (
              <span key={inst} className="text-[11px] px-2 py-0.5 rounded-lg border mp-border mp-surface-2 mp-muted">
                {inst}
              </span>
            ))}
          </div>
        )}

        {trader.ownerId !== myProfile.ownerId && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={toggleFollow}
              className={`px-3.5 py-1.5 rounded-xl border text-xs cursor-pointer ${
                followingNow ? 'mp-border mp-surface-2 mp-text' : 'mp-green-bg mp-green-border font-semibold'
              }`}
            >
              {followingNow ? 'Following' : 'Follow'}
            </button>
            {isFriend && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onMessage(trader.ownerId, trader.username, trader.displayName);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Message
              </button>
            )}
            <button
              type="button"
              onClick={() => blockUser(myProfile.ownerId, trader.ownerId, trader.username).then(onClose)}
              className="px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted hover:mp-red cursor-pointer"
            >
              Block
            </button>
            <button
              type="button"
              onClick={() => setShowReport(true)}
              className="px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted hover:mp-red cursor-pointer"
            >
              Report
            </button>
          </div>
        )}

        <div className="border-t mp-border-subtle pt-3 space-y-2">
          <h4 className="text-xs font-semibold mp-muted">Published posts ({posts.length})</h4>
          {posts.length === 0 ? (
            <p className="text-xs mp-faint">No visible posts yet.</p>
          ) : (
            posts.map((p) => (
              <div key={p.id} className="rounded-xl border mp-border mp-surface-2 p-3 space-y-1 text-xs">
                <div className="flex items-center justify-between text-[11px] mp-faint">
                  <span className="capitalize">{p.category}</span>
                  <span>{formatRelativeTime(p.createdAt)}</span>
                </div>
                {p.title && <div className="font-semibold mp-text">{p.title}</div>}
                <p className="mp-muted line-clamp-3 leading-relaxed">{p.body}</p>
              </div>
            ))
          )}
        </div>

        {showReport && (
          <ReportModal
            reporterId={myProfile.ownerId}
            reporterUsername={myProfile.username}
            targetType="user"
            targetId={trader.ownerId}
            targetLabel={`@${trader.username}`}
            onClose={() => setShowReport(false)}
          />
        )}
      </div>
    </div>
  );
}
