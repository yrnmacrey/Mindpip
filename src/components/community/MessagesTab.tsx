import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Pin,
  Reply,
  Search,
  Send,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  communityMediaToAttachmentMeta,
  type BlockEdge,
  type CommunityMediaItem,
  type CommunityProfile,
  type Conversation,
  type DirectMessage,
  type FollowEdge,
  type FriendRequest,
  type Friendship,
  type PostChartMeta,
} from '../../types/community';
import {
  acceptFriendRequest,
  declineFriendRequest,
  deleteDirectMessage,
  followTrader,
  formatRelativeTime,
  listPublicTraders,
  markConversationRead,
  openOrCreateConversation,
  searchTradersByUsername,
  sendDirectMessage,
  sendFriendRequest,
  subscribeDirectMessages,
  toggleMessageReaction,
  togglePinDirectMessage,
  unfollowTrader,
} from '../../lib/communityService';
import { uploadSharedMedia } from '../../lib/sharedMediaVault';
import { ScreenshotLightbox, type LightboxItem } from '../ScreenshotLightbox';
import {
  SharedMediaAudio,
  SharedMediaImage,
  SimpleVoiceRecorderButton,
  TraderAvatar,
} from './CommunityShared';

const QUICK_REACTIONS = ['👍', '🎯', '🔥', '🙏'];

function formatBubbleTime(ts: unknown): string {
  if (!ts) return '';
  let ms = 0;
  if (typeof ts === 'number') ms = ts;
  else if (typeof ts === 'string') ms = Date.parse(ts) || 0;
  else if (typeof ts === 'object' && 'toMillis' in (ts as Record<string, unknown>)) {
    ms = (ts as { toMillis: () => number }).toMillis();
  }
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

type ChatListFilter = 'all' | 'friends' | 'requests';

export function MessagesTab({
  myProfile,
  conversations,
  friendships,
  incomingReqs = [],
  outgoingReqs = [],
  following = [],
  blocked = [],
  activeConvId,
  onSelectConv,
  onInviteToSession,
  onViewProfile,
  onOpenUpdates,
}: {
  myProfile: CommunityProfile;
  conversations: Conversation[];
  friendships: Friendship[];
  incomingReqs?: FriendRequest[];
  outgoingReqs?: FriendRequest[];
  following?: FollowEdge[];
  blocked?: BlockEdge[];
  activeConvId: string | null;
  onSelectConv: (id: string | null) => void;
  onInviteToSession?: (friendUid: string) => void;
  onViewProfile?: (trader: CommunityProfile) => void;
  onOpenUpdates?: () => void;
}) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchTerm, setChatSearchTerm] = useState('');
  const [replyTo, setReplyTo] = useState<DirectMessage | null>(null);
  const [showChartForm, setShowChartForm] = useState(false);
  const [chartInstrument, setChartInstrument] = useState('');
  const [chartBias, setChartBias] = useState<'Bullish' | 'Bearish' | 'Neutral' | 'Range'>('Neutral');
  const [chartNote, setChartNote] = useState('');
  const [sending, setSending] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null);

  // WhatsApp-style left sidebar username search state
  const [listFilter, setListFilter] = useState<ChatListFilter>('all');
  const [usernameQuery, setUsernameQuery] = useState('');
  const [publicPool, setPublicPool] = useState<CommunityProfile[]>([]);
  const [searchResults, setSearchResults] = useState<CommunityProfile[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listPublicTraders(60)
      .then(setPublicPool)
      .catch(() => {});
  }, []);

  const flashNotice = (msg: string) => {
    setActionNotice(msg);
    window.setTimeout(() => setActionNotice(null), 2600);
  };

  // Debounced live username search
  useEffect(() => {
    const trimmed = usernameQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchingUsers(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const found = await searchTradersByUsername(trimmed, publicPool, myProfile.ownerId);
        if (active) setSearchResults(found);
      } finally {
        if (active) setSearchingUsers(false);
      }
    }, 240);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [usernameQuery, publicPool, myProfile.ownerId]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;
  const otherUid = activeConv?.participantIds.find((id) => id !== myProfile.ownerId) || '';
  const otherUsername = activeConv ? activeConv.participantUsernames[otherUid] || 'friend' : '';
  const otherDisplayName = activeConv
    ? activeConv.participantDisplayNames[otherUid] || otherUsername
    : '';

  const friendSet = useMemo(() => {
    const s = new Set<string>();
    friendships.forEach((f) => f.memberIds.forEach((id) => id !== myProfile.ownerId && s.add(id)));
    return s;
  }, [friendships, myProfile.ownerId]);
  const followingSet = useMemo(() => new Set(following.map((f) => f.followeeId)), [following]);
  const outReqSet = useMemo(() => new Set(outgoingReqs.map((r) => r.toUid)), [outgoingReqs]);
  const inReqMap = useMemo(() => {
    const m = new Map<string, FriendRequest>();
    incomingReqs.forEach((r) => m.set(r.fromUid, r));
    return m;
  }, [incomingReqs]);
  const blockedSet = useMemo(() => new Set(blocked.map((b) => b.blockedUid)), [blocked]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    markConversationRead(activeConvId, myProfile.ownerId);
    return subscribeDirectMessages(activeConvId, (list) => {
      setMessages(list);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    });
  }, [activeConvId, myProfile.ownerId]);

  const filteredMessages = useMemo(() => {
    const q = chatSearchTerm.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        m.text.toLowerCase().includes(q) ||
        m.chartShare?.instrument?.toLowerCase().includes(q) ||
        m.chartShare?.areaOfInterest?.toLowerCase().includes(q)
    );
  }, [messages, chatSearchTerm]);

  const qLower = usernameQuery.trim().replace(/^@/, '').toLowerCase();

  const visibleConversations = useMemo(() => {
    return conversations.filter((c) => {
      const peerUid = c.participantIds.find((id) => id !== myProfile.ownerId) || '';
      if (blockedSet.has(peerUid)) return false;
      if (!qLower) return true;
      const peerName = (c.participantDisplayNames[peerUid] || '').toLowerCase();
      const peerHandle = (c.participantUsernames[peerUid] || '').toLowerCase();
      return peerName.includes(qLower) || peerHandle.includes(qLower);
    });
  }, [conversations, myProfile.ownerId, blockedSet, qLower]);

  const existingPeerSet = useMemo(() => {
    const s = new Set<string>();
    conversations.forEach((c) => {
      const peerUid = c.participantIds.find((id) => id !== myProfile.ownerId);
      if (peerUid) s.add(peerUid);
    });
    return s;
  }, [conversations, myProfile.ownerId]);

  const friendsWithoutChat = useMemo(() => {
    return friendships.filter((f) => {
      const peerUid = f.memberIds.find((id) => id !== myProfile.ownerId) || '';
      if (!peerUid || existingPeerSet.has(peerUid) || blockedSet.has(peerUid)) return false;
      if (!qLower) return true;
      const peerName = (f.memberDisplayNames[peerUid] || '').toLowerCase();
      const peerHandle = (f.memberUsernames[peerUid] || '').toLowerCase();
      return peerName.includes(qLower) || peerHandle.includes(qLower);
    });
  }, [friendships, myProfile.ownerId, existingPeerSet, blockedSet, qLower]);

  const visibleSearchResults = useMemo(
    () => searchResults.filter((t) => !blockedSet.has(t.ownerId)),
    [searchResults, blockedSet]
  );

  const handleStartChat = async (peerUid: string, peerUsername: string, peerDisplayName: string) => {
    const cid = await openOrCreateConversation(myProfile, peerUid, peerUsername, peerDisplayName);
    setUsernameQuery('');
    onSelectConv(cid);
  };

  const handleSendFriendRequest = async (trader: CommunityProfile) => {
    setBusyUid(trader.ownerId);
    try {
      await sendFriendRequest(myProfile, trader);
      flashNotice(`Friend request sent to @${trader.username}`);
    } catch (e) {
      flashNotice(e instanceof Error ? e.message : 'Could not send request.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleAcceptRequest = async (req: FriendRequest) => {
    setBusyUid(req.fromUid);
    try {
      await acceptFriendRequest(req, myProfile);
      flashNotice(`You and @${req.fromUsername} are now friends!`);
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleFollow = async (trader: CommunityProfile) => {
    setBusyUid(trader.ownerId);
    try {
      if (followingSet.has(trader.ownerId)) {
        await unfollowTrader(myProfile.ownerId, trader.ownerId);
        flashNotice(`Unfollowed @${trader.username}`);
      } else {
        await followTrader(myProfile, trader);
        flashNotice(`Following @${trader.username}`);
      }
    } finally {
      setBusyUid(null);
    }
  };

  const handleSend = async (media?: CommunityMediaItem[], chartShare?: PostChartMeta) => {
    if (!activeConv || (!draft.trim() && !media?.length && !chartShare)) return;
    setSending(true);
    try {
      await sendDirectMessage({
        convId: activeConv.id,
        sender: myProfile,
        recipientUid: otherUid,
        text: draft,
        media,
        chartShare,
        replyTo: replyTo
          ? { id: replyTo.id, text: replyTo.text || 'Attachment', sender: replyTo.senderUsername }
          : undefined,
      });
      setDraft('');
      setReplyTo(null);
      setShowChartForm(false);
      setChartInstrument('');
      setChartNote('');
    } finally {
      setSending(false);
    }
  };

  const handleAttachImage = async (file: File | undefined) => {
    if (!file || !activeConv) return;
    setSending(true);
    try {
      const item = await uploadSharedMedia(
        file,
        file.name,
        'image',
        'restricted',
        activeConv.participantIds
      );
      await handleSend([item]);
    } finally {
      setSending(false);
    }
  };

  const handleVoice = async (blob: Blob, durationSec: number) => {
    if (!activeConv) return;
    setSending(true);
    try {
      const item = await uploadSharedMedia(
        blob,
        `voice_${Date.now()}.webm`,
        'audio',
        'restricted',
        activeConv.participantIds,
        { durationSec }
      );
      await handleSend([item]);
    } finally {
      setSending(false);
    }
  };

  const otherReadAt = activeConv?.readBy?.[otherUid] ? Date.parse(activeConv.readBy[otherUid]) : 0;

  return (
    <div className="h-full flex min-h-0 overflow-hidden">
      {/* ─── Left Pane: WhatsApp Chat List + Live Username Search ─── */}
      <aside
        className={`${
          activeConvId ? 'hidden md:flex' : 'flex'
        } w-full md:w-[348px] lg:w-[376px] border-r mp-border-subtle flex-col mp-surface shrink-0 min-h-0`}
      >
        {/* Top bar */}
        <div className="h-14 px-4 mp-wa-header border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
          <h2 className="text-[17px] font-semibold tracking-tight mp-text">Chats</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setListFilter('all');
                searchInputRef.current?.focus();
              }}
              className="p-2 rounded-full mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
              title="Find trader by @username"
              aria-label="Search username"
            >
              <UserPlus className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Live @username Search Bar */}
        <div className="px-3 pt-2.5 pb-2 space-y-2 shrink-0 border-b mp-border-subtle">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 mp-muted absolute left-3 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={usernameQuery}
              onChange={(e) => setUsernameQuery(e.target.value)}
              placeholder="Search @username or chat…"
              className="w-full pl-9 pr-8 py-2 rounded-xl mp-surface-2 text-[13px] mp-text placeholder:mp-faint focus:outline-none focus:ring-1 focus:ring-emerald-600/50"
            />
            {usernameQuery && (
              <button
                type="button"
                onClick={() => setUsernameQuery('')}
                className="p-1 rounded-full mp-muted hover:mp-text absolute right-2 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter buttons */}
          <div className="flex items-center gap-1.5">
            {(
              [
                ['all', 'All'],
                ['friends', `Friends (${friendships.length})`],
                ['requests', incomingReqs.length > 0 ? `Requests (${incomingReqs.length})` : 'Requests'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setListFilter(id)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  listFilter === id
                    ? 'mp-green-bg mp-green-border border'
                    : 'mp-surface-2 mp-muted hover:mp-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {actionNotice && (
            <div className="text-[11px] mp-green px-1">{actionNotice}</div>
          )}
        </div>

        {/* Scrollable Rows */}
        <div className="flex-1 overflow-y-auto divide-y mp-border-subtle">
          {/* Live Directory Search Results */}
          {usernameQuery.trim() && (
            <div>
              <div className="px-4 py-2 text-[11px] font-medium mp-green mp-surface-2/60 flex items-center justify-between">
                <span>Traders matching &ldquo;{usernameQuery.trim()}&rdquo;</span>
                {searchingUsers && <span className="mp-faint">Searching…</span>}
              </div>

              {!searchingUsers && visibleSearchResults.length === 0 ? (
                <div className="px-4 py-4 text-xs mp-muted">
                  No trader found. Try the exact @username (letters, numbers, underscores).
                </div>
              ) : (
                visibleSearchResults.map((trader) => {
                  const isFriend = friendSet.has(trader.ownerId);
                  const isFollowing = followingSet.has(trader.ownerId);
                  const hasOutgoing = outReqSet.has(trader.ownerId);
                  const incoming = inReqMap.get(trader.ownerId);
                  const busy = busyUid === trader.ownerId;

                  return (
                    <div
                      key={trader.ownerId}
                      className="px-3.5 py-2.5 flex items-center gap-3 hover:mp-surface-2/70 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onViewProfile?.(trader)}
                        className="shrink-0 cursor-pointer"
                        aria-label={`View ${trader.displayName}'s profile`}
                      >
                        <TraderAvatar
                          displayName={trader.displayName}
                          avatarUrl={trader.avatarUrl}
                          preset={trader.avatarPreset}
                          size="lg"
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[13px] font-semibold mp-text truncate">
                            {trader.displayName}
                          </span>
                          {trader.visibility === 'private' && (
                            <Lock className="w-3 h-3 mp-faint shrink-0" />
                          )}
                        </div>
                        <div className="text-xs mp-muted truncate">
                          @{trader.username} · {trader.tradingStyle}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isFriend ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleStartChat(trader.ownerId, trader.username, trader.displayName)
                            }
                            className="px-3 py-1.5 rounded-lg mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                          >
                            Chat
                          </button>
                        ) : incoming ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAcceptRequest(incoming)}
                            className="px-2.5 py-1.5 rounded-lg mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                          >
                            Accept
                          </button>
                        ) : hasOutgoing ? (
                          <span className="px-2 py-1 text-[11px] mp-faint inline-flex items-center gap-1">
                            <UserCheck className="w-3 h-3" /> Sent
                          </span>
                        ) : (
                          <>
                            {trader.visibility === 'public' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleFollow(trader)}
                                className="px-2 py-1 rounded-lg mp-surface-2 text-[11px] mp-muted hover:mp-text cursor-pointer"
                              >
                                {isFollowing ? 'Following' : 'Follow'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSendFriendRequest(trader)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" /> Add
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Friend Requests Filter View */}
          {listFilter === 'requests' && (
            <div>
              {incomingReqs.length === 0 && outgoingReqs.length === 0 ? (
                <div className="p-8 text-center text-xs mp-muted">
                  No pending friend requests. Search an @username above to connect with friends.
                </div>
              ) : (
                <>
                  {incomingReqs.map((r) => (
                    <div key={r.id} className="px-3.5 py-3 flex items-center gap-3">
                      <TraderAvatar displayName={r.fromDisplayName} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold mp-text truncate">
                          {r.fromDisplayName}
                        </div>
                        <div className="text-xs mp-muted truncate">@{r.fromUsername}</div>
                        {r.note && (
                          <div className="text-[11px] mp-faint truncate mt-0.5">{r.note}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAcceptRequest(r)}
                          className="p-2 rounded-full mp-green-bg mp-green-border border cursor-pointer"
                          title="Accept"
                        >
                          <Check className="w-3.5 h-3.5 mp-green" />
                        </button>
                        <button
                          type="button"
                          onClick={() => declineFriendRequest(r.id)}
                          className="p-2 rounded-full mp-surface-2 mp-muted hover:mp-red cursor-pointer"
                          title="Decline"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {outgoingReqs.map((r) => (
                    <div key={r.id} className="px-3.5 py-3 flex items-center gap-3 opacity-80">
                      <TraderAvatar displayName={r.toDisplayName} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold mp-text truncate">{r.toDisplayName}</div>
                        <div className="text-[11px] mp-muted truncate">
                          @{r.toUsername} · Request sent
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* Active Chats (WhatsApp style rows) */}
          {listFilter === 'all' &&
            visibleConversations.map((c) => {
              const peerUid = c.participantIds.find((id) => id !== myProfile.ownerId) || '';
              const peerName =
                c.participantDisplayNames[peerUid] || c.participantUsernames[peerUid] || 'Friend';
              const peerHandle = c.participantUsernames[peerUid] || '';
              const active = c.id === activeConvId;
              const lastSentByMe = c.lastMessageSenderId === myProfile.ownerId;
              const peerReadIso = c.readBy?.[peerUid];
              const lastAtMs =
                c.lastMessageAt &&
                typeof c.lastMessageAt === 'object' &&
                'toMillis' in (c.lastMessageAt as Record<string, unknown>)
                  ? (c.lastMessageAt as { toMillis: () => number }).toMillis()
                  : 0;
              const seen = lastSentByMe && peerReadIso && Date.parse(peerReadIso) >= lastAtMs && lastAtMs > 0;

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectConv(c.id)}
                  className={`w-full text-left px-3.5 py-3 flex items-center gap-3 cursor-pointer transition-colors ${
                    active ? 'mp-surface-2' : 'hover:mp-surface-2/60'
                  }`}
                >
                  <TraderAvatar displayName={peerName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-medium mp-text truncate">{peerName}</span>
                      <span className="text-[11px] mp-faint tabular-nums shrink-0">
                        {formatRelativeTime(c.lastMessageAt || c.updatedAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5 min-w-0">
                      {lastSentByMe && c.lastMessageText && (
                        <CheckCheck
                          className={`w-3.5 h-3.5 shrink-0 ${seen ? 'mp-wa-read' : 'mp-faint'}`}
                        />
                      )}
                      <span className="text-[12.5px] mp-muted truncate">
                        {c.lastMessageText || `@${peerHandle}`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}

          {/* Friends ready to chat */}
          {(listFilter === 'friends' || (listFilter === 'all' && friendsWithoutChat.length > 0)) &&
            (listFilter === 'friends' ? friendships : friendsWithoutChat).map((f) => {
              const peerUid = f.memberIds.find((id) => id !== myProfile.ownerId) || '';
              const peerName = f.memberDisplayNames[peerUid] || f.memberUsernames[peerUid];
              const peerHandle = f.memberUsernames[peerUid] || '';
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleStartChat(peerUid, peerHandle, peerName)}
                  className="w-full text-left px-3.5 py-3 flex items-center gap-3 hover:mp-surface-2/60 cursor-pointer transition-colors"
                >
                  <TraderAvatar displayName={peerName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium mp-text truncate">{peerName}</div>
                    <div className="text-[12px] mp-muted truncate">
                      @{peerHandle} · Tap to chat
                    </div>
                  </div>
                </button>
              );
            })}

          {/* Empty state when no chats or friends */}
          {listFilter !== 'requests' &&
            !usernameQuery.trim() &&
            visibleConversations.length === 0 &&
            friendships.length === 0 && (
              <div className="px-6 py-12 text-center space-y-2">
                <MessageCircle className="w-8 h-8 mp-faint mx-auto" />
                <p className="text-sm font-medium mp-text">No chats yet</p>
                <p className="text-xs mp-muted leading-relaxed">
                  Type a trader&apos;s <span className="font-medium mp-text">@username</span> in the search bar above to find them, send a friend request, and start chatting.
                </p>
              </div>
            )}
        </div>
      </aside>

      {/* ─── Right Pane: WhatsApp Wallpaper Conversation Stage ─── */}
      <div className={`${activeConvId ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0 min-h-0`}>
        {!activeConv ? (
          <div className="flex-1 mp-wa-canvas flex flex-col items-center justify-center p-8 text-center">
            <div className="max-w-md space-y-4">
              <div className="w-16 h-16 rounded-full mp-surface border mp-border flex items-center justify-center mx-auto mp-shadow-sm">
                <MessageCircle className="w-8 h-8 mp-green" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-semibold mp-text">TradeMind Community</h3>
                <p className="text-xs mp-muted leading-relaxed">
                  Search any trader by <strong className="mp-text">@username</strong> on the left to connect, exchange real-time chart screenshots and voice notes, or run collaborative Trading Sessions.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => searchInputRef.current?.focus()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" /> Search @username
                </button>
                {onOpenUpdates && (
                  <button
                    type="button"
                    onClick={onOpenUpdates}
                    className="px-4 py-2 rounded-full mp-surface border mp-border text-xs font-medium mp-text cursor-pointer"
                  >
                    Open Feed
                  </button>
                )}
              </div>
              <p className="text-[11px] mp-faint inline-flex items-center gap-1 pt-4">
                <Lock className="w-3 h-3" /> Private journal entries, P&amp;L, and account data stay private.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Conversation Header */}
            <div className="h-14 px-3.5 mp-wa-header border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectConv(null)}
                  className="md:hidden p-1.5 rounded-full mp-muted hover:mp-text cursor-pointer"
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <TraderAvatar displayName={otherDisplayName} size="md" />
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold mp-text truncate">{otherDisplayName}</div>
                  <div className="text-[11.5px] mp-muted truncate">@{otherUsername} · Friend</div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {chatSearchOpen ? (
                  <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 rounded-full px-2.5 py-1">
                    <Search className="w-3.5 h-3.5 mp-muted" />
                    <input
                      type="text"
                      autoFocus
                      value={chatSearchTerm}
                      onChange={(e) => setChatSearchTerm(e.target.value)}
                      placeholder="Find in chat…"
                      className="bg-transparent text-xs mp-text w-28 sm:w-40 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setChatSearchTerm('');
                        setChatSearchOpen(false);
                      }}
                      className="mp-muted hover:mp-text cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setChatSearchOpen(true)}
                    className="p-2 rounded-full mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    title="Search messages"
                  >
                    <Search className="w-[18px] h-[18px]" />
                  </button>
                )}
                {onInviteToSession && (
                  <button
                    type="button"
                    onClick={() => onInviteToSession(otherUid)}
                    className="p-2 rounded-full mp-muted hover:mp-green hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    title="Start collaborative Trading Session"
                  >
                    <Users className="w-[18px] h-[18px]" />
                  </button>
                )}
              </div>
            </div>

            {activeConv.pinnedMessageText && (
              <div className="px-4 py-1.5 mp-surface border-b mp-border-subtle flex items-center gap-2 text-xs mp-muted shrink-0">
                <Pin className="w-3.5 h-3.5 mp-green shrink-0" />
                <span className="truncate">{activeConv.pinnedMessageText}</span>
              </div>
            )}

            {/* Wallpaper Message Stream */}
            <div className="flex-1 overflow-y-auto mp-wa-canvas px-3 sm:px-6 lg:px-12 py-4 space-y-1.5">
              {filteredMessages.length === 0 ? (
                <div className="text-center py-8">
                  <span className="inline-block px-3 py-1 rounded-lg mp-surface text-xs mp-muted mp-shadow-sm">
                    {chatSearchTerm ? 'No matching messages.' : 'Say hello to start your private chat.'}
                  </span>
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const mine = msg.senderId === myProfile.ownerId;
                  const msgMs =
                    msg.createdAt &&
                    typeof msg.createdAt === 'object' &&
                    'toMillis' in (msg.createdAt as Record<string, unknown>)
                      ? (msg.createdAt as { toMillis: () => number }).toMillis()
                      : Date.now();
                  const isRead = mine && otherReadAt > 0 && otherReadAt >= msgMs;
                  const reactionEntries = Object.entries(msg.reactions || {});

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'} ${
                        reactionEntries.length > 0 ? 'pb-2.5' : ''
                      }`}
                    >
                      <div
                        className={`relative max-w-[85%] sm:max-w-[70%] lg:max-w-[60%] px-3 py-1.5 rounded-xl group ${
                          mine
                            ? 'mp-wa-bubble-out rounded-tr-sm'
                            : 'mp-wa-bubble-in rounded-tl-sm'
                        }`}
                      >
                        {msg.replyToText && (
                          <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-black/25 text-[11px]">
                            <div className="font-semibold mp-green">@{msg.replyToSender}</div>
                            <div className="truncate opacity-80">{msg.replyToText}</div>
                          </div>
                        )}

                        {msg.chartShare && (
                          <div className="mb-1.5 rounded-lg bg-black/5 dark:bg-black/20 px-2.5 py-2 text-xs space-y-0.5">
                            <div className="font-semibold inline-flex items-center gap-1.5">
                              <TrendingUp className="w-3.5 h-3.5 mp-green" />
                              <span>
                                {msg.chartShare.instrument} · {msg.chartShare.bias}
                              </span>
                            </div>
                            {msg.chartShare.areaOfInterest && (
                              <div className="opacity-85 text-[11.5px]">
                                {msg.chartShare.areaOfInterest}
                              </div>
                            )}
                          </div>
                        )}

                        {(msg.media || []).map((m) => (
                          <div key={m.id} className="mb-1.5">
                            {m.kind === 'image' ? (
                              <SharedMediaImage
                                item={m}
                                compact
                                onOpenLightbox={(url, item) =>
                                  setLightbox({
                                    url,
                                    meta: communityMediaToAttachmentMeta(item),
                                    label: item.name,
                                  })
                                }
                              />
                            ) : (
                              <SharedMediaAudio item={m} />
                            )}
                          </div>
                        ))}

                        <div className="flex items-end gap-2">
                          {msg.text && (
                            <p className="text-[13.5px] whitespace-pre-wrap leading-[1.42] break-words">
                              {msg.text}
                            </p>
                          )}
                          <span className="ml-auto shrink-0 inline-flex items-center gap-1 text-[10.5px] mp-wa-meta tabular-nums translate-y-0.5">
                            {msg.pinned && <Pin className="w-2.5 h-2.5 mp-green" />}
                            <span>{formatBubbleTime(msg.createdAt)}</span>
                            {mine && (
                              <CheckCheck
                                className={`w-3.5 h-3.5 ${isRead ? 'mp-wa-read' : ''}`}
                              />
                            )}
                          </span>
                        </div>

                        {reactionEntries.length > 0 && (
                          <div
                            className={`absolute -bottom-2.5 ${
                              mine ? 'left-2' : 'right-2'
                            } flex items-center gap-0.5 px-1.5 py-0.5 rounded-full mp-surface border mp-border text-[11px] mp-shadow-sm`}
                          >
                            {reactionEntries.map(([uid, emoji]) => (
                              <span key={uid}>{emoji}</span>
                            ))}
                          </div>
                        )}

                        {/* Hover Quick Actions */}
                        <div
                          className={`hidden group-hover:flex items-center gap-0.5 px-1.5 py-0.5 rounded-full mp-surface border mp-border mp-shadow-sm absolute -top-3 ${
                            mine ? 'left-2' : 'right-2'
                          } z-10`}
                        >
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() =>
                                toggleMessageReaction(activeConv.id, msg, myProfile.ownerId, emoji)
                              }
                              className="text-xs px-1 rounded-full hover:mp-surface-2 cursor-pointer"
                            >
                              {emoji}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setReplyTo(msg)}
                            className="p-1 mp-muted hover:mp-text cursor-pointer"
                            title="Reply"
                          >
                            <Reply className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePinDirectMessage(activeConv.id, msg)}
                            className="p-1 mp-muted hover:mp-text cursor-pointer"
                            title="Pin"
                          >
                            <Pin className="w-3 h-3" />
                          </button>
                          {mine && (
                            <button
                              type="button"
                              onClick={() => deleteDirectMessage(activeConv.id, msg.id)}
                              className="p-1 mp-muted hover:mp-red cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {/* Bottom WhatsApp Composer Bar */}
            <div className="px-3 py-2.5 mp-wa-header border-t mp-border-subtle space-y-2 shrink-0">
              {replyTo && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl mp-surface text-xs mp-muted">
                  <span className="truncate">
                    Replying to <strong className="mp-green">@{replyTo.senderUsername}</strong>:{' '}
                    {replyTo.text || 'Attachment'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="cursor-pointer mp-muted hover:mp-text"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {showChartForm && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-xl mp-surface border mp-border">
                  <input
                    type="text"
                    value={chartInstrument}
                    onChange={(e) => setChartInstrument(e.target.value)}
                    placeholder="Pair (XAU/USD)"
                    className="px-2.5 py-1.5 rounded-lg mp-surface-2 text-xs mp-text focus:outline-none"
                  />
                  <select
                    value={chartBias}
                    onChange={(e) => setChartBias(e.target.value as typeof chartBias)}
                    className="px-2.5 py-1.5 rounded-lg mp-surface-2 text-xs mp-text focus:outline-none"
                  >
                    <option value="Neutral">Neutral</option>
                    <option value="Bullish">Bullish</option>
                    <option value="Bearish">Bearish</option>
                    <option value="Range">Range</option>
                  </select>
                  <input
                    type="text"
                    value={chartNote}
                    onChange={(e) => setChartNote(e.target.value)}
                    placeholder="Key level / idea"
                    className="col-span-2 px-2.5 py-1.5 rounded-lg mp-surface-2 text-xs mp-text focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      chartInstrument.trim() &&
                      handleSend(undefined, {
                        instrument: chartInstrument.trim().toUpperCase(),
                        bias: chartBias,
                        areaOfInterest: chartNote.trim() || undefined,
                      })
                    }
                    className="col-span-2 sm:col-span-4 py-1.5 rounded-lg mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                  >
                    Send chart setup
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <label
                  className="p-2 rounded-full mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
                  title="Attach screenshot"
                >
                  <ImageIcon className="w-5 h-5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleAttachImage(e.target.files?.[0])}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowChartForm((v) => !v)}
                  className="p-2 rounded-full mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
                  title="Share chart setup"
                >
                  <TrendingUp className="w-5 h-5" />
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a message"
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-full mp-surface text-[13.5px] mp-text placeholder:mp-faint focus:outline-none"
                />
                {draft.trim() ? (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend()}
                    className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                ) : (
                  <SimpleVoiceRecorderButton onRecorded={handleVoice} disabled={sending} label="" />
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {lightbox && (
        <ScreenshotLightbox items={[lightbox]} initialIndex={0} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}
