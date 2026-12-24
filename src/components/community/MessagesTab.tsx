import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BarChart2,
  BellOff,
  Check,
  CheckCheck,
  Clock,
  Columns2,
  Copy,
  Edit3,
  Forward,
  Image as ImageIcon,
  Info,
  Lock,
  MessageCircle,
  Paperclip,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Sparkles,
  Star,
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
  type CommunityGroup,
  type CommunityMediaItem,
  type CommunityPost,
  type CommunityProfile,
  type Conversation,
  type DirectMessage,
  type FollowEdge,
  type FriendRequest,
  type Friendship,
  type PollData,
  type PostChartMeta,
  type SavedPostItem,
  type ShareableAppTabId,
  type TabShareMeta,
  type TradingSessionRoom,
} from '../../types/community';
import {
  acceptFriendRequest,
  createGroupConversation,
  declineFriendRequest,
  editDirectMessage,
  findTraderByExactUsername,
  followTrader,
  formatRelativeTime,
  forwardDirectMessage,
  markConversationRead,
  openOrCreateConversation,
  sendDirectMessage,
  sendFriendRequest,
  setConversationSharedTab,
  setTypingStatus,
  softDeleteDirectMessage,
  subscribeDirectMessages,
  toggleConversationFlag,
  toggleMessageReaction,
  togglePinDirectMessage,
  toggleStarDirectMessage,
  unfollowTrader,
  voteOnPoll,
} from '../../lib/communityService';
import { smartFuzzySearch } from '../../lib/fuzzySearch';
import { useTraderDirectory } from '../../lib/useTraderDirectory';
import { uploadSharedMedia } from '../../lib/sharedMediaVault';
import { ScreenshotLightbox, type LightboxItem } from '../ScreenshotLightbox';
import {
  SharedMediaAudio,
  SharedMediaFile,
  SharedMediaImage,
  SimpleVoiceRecorderButton,
  TraderAvatar,
} from './CommunityShared';
import {
  ChatInfoDrawer,
  CreateGroupModal,
  CreatePollModal,
  ForwardMessageModal,
  MessageTextFormatted,
} from './WhatsAppChatModals';
import { SHAREABLE_TAB_OPTIONS, SharedTabDock } from './SharedTabDock';
import { MindpipWordmark } from '../MindpipWordmark';
import { getActiveMarketSession } from '../DeskStatusBar';

const QUICK_REACTIONS = ['👍', '🎯', '🔥', '🙏', '❤️'];
const QUICK_EMOJIS = ['📈', '📉', '🎯', '🔥', '✅', '⚠️', '🧠', '💡', '👏', '🙏', '👀', '⏳', '❤️', '🙌', '🚀', '💬'];
const TRADER_PROMPTS: Array<{ label: string; text: string }> = [
  { label: 'Bias', text: 'Higher-timeframe bias on [PAIR]: ' },
  { label: 'Key Level', text: 'Watching area of interest at [LEVEL] for confirmation.' },
  { label: 'Risk Check', text: 'Invalidation sits at [PRICE]. Is risk within plan?' },
  { label: 'Lesson', text: 'Key takeaway from this session: ' },
];

function getMsgMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && 'toMillis' in (ts as Record<string, unknown>)) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function getDayKey(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDateDivider(ms: number): string {
  if (!ms) return '';
  const target = new Date(ms);
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
  const key = `${target.getFullYear()}-${target.getMonth()}-${target.getDate()}`;
  if (key === todayKey) return 'Today';
  if (key === yestKey) return 'Yesterday';
  return target.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: target.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function formatBubbleTime(ts: unknown): string {
  const ms = getMsgMillis(ts);
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

type ChatListFilter = 'all' | 'groups' | 'archived' | 'friends' | 'requests';

function getActiveTypers(conv: Conversation | null, myUid: string, nowMs: number): string[] {
  if (!conv?.typingBy) return [];
  const names: string[] = [];
  for (const [uid, ts] of Object.entries(conv.typingBy)) {
    if (uid === myUid || typeof ts !== 'number') continue;
    if (nowMs - ts < 5500) {
      names.push(
        conv.participantUsernames?.[uid] ||
          conv.participantDisplayNames?.[uid] ||
          'Someone'
      );
    }
  }
  return names;
}

export function MessagesTab({
  myProfile,
  conversations,
  friendships,
  incomingReqs = [],
  outgoingReqs = [],
  following = [],
  blocked = [],
  posts = [],
  savedPosts = [],
  communities = [],
  sessions = [],
  activeConvId,
  onSelectConv,
  onInviteToSession,
  onViewProfile,
  onSelectAuthor,
  onOpenUpdates,
  onOpenSessions,
  isAdmin = false,
}: {
  myProfile: CommunityProfile;
  conversations: Conversation[];
  friendships: Friendship[];
  incomingReqs?: FriendRequest[];
  outgoingReqs?: FriendRequest[];
  following?: FollowEdge[];
  blocked?: BlockEdge[];
  posts?: CommunityPost[];
  savedPosts?: SavedPostItem[];
  communities?: CommunityGroup[];
  sessions?: TradingSessionRoom[];
  activeConvId: string | null;
  onSelectConv: (id: string | null) => void;
  onInviteToSession?: (friendUid: string) => void;
  onViewProfile?: (trader: CommunityProfile) => void;
  onSelectAuthor?: (uid: string) => void;
  onOpenUpdates?: () => void;
  onOpenSessions?: () => void;
  isAdmin?: boolean;
}) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchTerm, setChatSearchTerm] = useState('');
  const [replyTo, setReplyTo] = useState<DirectMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<DirectMessage | null>(null);
  const [showChartForm, setShowChartForm] = useState(false);
  const [chartInstrument, setChartInstrument] = useState('');
  const [chartBias, setChartBias] = useState<'Bullish' | 'Bearish' | 'Neutral' | 'Range'>('Neutral');
  const [chartNote, setChartNote] = useState('');
  const [sending, setSending] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // WhatsApp-style modals & drawers
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [forwardingMsg, setForwardingMsg] = useState<DirectMessage | null>(null);
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);

  // Side-by-side Tab Sharing Dock (NO video calls)
  const [sharedTabOpen, setSharedTabOpen] = useState(false);
  const [sharedTabId, setSharedTabId] = useState<ShareableAppTabId>('feed');
  const [sharedTabMode, setSharedTabMode] = useState<'app' | 'browser'>('app');
  const [sharedTabExpanded, setSharedTabExpanded] = useState(false);
  const [sharedTabSwapped, setSharedTabSwapped] = useState(false);

  // Tick clock for live typing expiration
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 2500);
    return () => window.clearInterval(id);
  }, []);

  // Left sidebar search state
  const [listFilter, setListFilter] = useState<ChatListFilter>('all');
  const [usernameQuery, setUsernameQuery] = useState('');
  const [exactMatch, setExactMatch] = useState<CommunityProfile | null>(null);
  const [checkingExact, setCheckingExact] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const {
    traders: publicPool,
    emailByUid,
    loading: poolLoading,
    error: searchError,
    retry: retryPool,
  } = useTraderDirectory(isAdmin);

  const [copiedHandle, setCopiedHandle] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [showPromptsBar, setShowPromptsBar] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const draftInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const msgRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastTypingSentRef = useRef(0);
  const typingStopTimerRef = useRef<number | null>(null);
  const marketSession = useMemo(() => getActiveMarketSession(new Date()), []);

  const flashNotice = (msg: string) => {
    setActionNotice(msg);
    window.setTimeout(() => setActionNotice(null), 2600);
  };

  const handleCopyMyUsername = async () => {
    try {
      await navigator.clipboard.writeText(`@${myProfile.username}`);
      setCopiedHandle(true);
      flashNotice(`Copied @${myProfile.username}`);
      window.setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      flashNotice(`Your handle is @${myProfile.username}`);
    }
  };

  const insertDraftText = (snippet: string) => {
    setDraft((prev) => (prev ? `${prev}${prev.endsWith(' ') ? '' : ' '}${snippet}` : snippet));
    setShowPromptsBar(false);
    draftInputRef.current?.focus();
  };

  const jumpToMessage = (msgId: string) => {
    const el = msgRefs.current[msgId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(msgId);
      window.setTimeout(() => setHighlightedMsgId((cur) => (cur === msgId ? null : cur)), 1800);
    }
  };

  // Reset contextual panels when switching chats
  useEffect(() => {
    setReplyTo(null);
    setEditingMsg(null);
    setDraft('');
    setShowChartForm(false);
    setShowToolsMenu(false);
    setChatSearchOpen(false);
    setChatSearchTerm('');
    return () => {
      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
    };
  }, [activeConvId]);

  // Background exact / normalized lookup for unlisted handles
  useEffect(() => {
    const trimmed = usernameQuery.trim().replace(/^@+/, '');
    if (trimmed.length < 3) {
      setExactMatch(null);
      setCheckingExact(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setCheckingExact(true);
      try {
        const hit = await findTraderByExactUsername(trimmed);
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
  }, [usernameQuery]);

  const searchOutcome = useMemo(() => {
    const trimmed = usernameQuery.trim();
    if (!trimmed) return null;
    const map = new Map<string, CommunityProfile>();
    for (const t of publicPool) map.set(t.ownerId, t);
    if (exactMatch && !map.has(exactMatch.ownerId)) map.set(exactMatch.ownerId, exactMatch);
    return smartFuzzySearch(
      trimmed,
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
  }, [usernameQuery, publicPool, exactMatch, isAdmin, emailByUid]);

  const searchingUsers = checkingExact || (poolLoading && publicPool.length === 0);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;
  const isGroup = activeConv?.kind === 'group';
  const otherUid = !isGroup
    ? activeConv?.participantIds.find((id) => id !== myProfile.ownerId) || ''
    : '';
  const otherUsername = activeConv ? activeConv.participantUsernames[otherUid] || 'friend' : '';
  const otherDisplayName = activeConv
    ? isGroup
      ? activeConv.groupName || 'Group chat'
      : activeConv.participantDisplayNames[otherUid] || otherUsername
    : '';
  const activeTypers = useMemo(
    () => getActiveTypers(activeConv, myProfile.ownerId, nowMs),
    [activeConv, myProfile.ownerId, nowMs]
  );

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
    void markConversationRead(activeConvId, myProfile.ownerId);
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
        m.senderUsername.toLowerCase().includes(q) ||
        m.poll?.question?.toLowerCase().includes(q) ||
        m.tabShare?.label?.toLowerCase().includes(q) ||
        m.chartShare?.instrument?.toLowerCase().includes(q) ||
        m.chartShare?.areaOfInterest?.toLowerCase().includes(q)
    );
  }, [messages, chatSearchTerm]);

  const qLower = usernameQuery.trim().replace(/^@/, '').toLowerCase();

  const archivedCount = useMemo(
    () => conversations.filter((c) => Boolean(c.archivedBy?.[myProfile.ownerId])).length,
    [conversations, myProfile.ownerId]
  );

  const visibleConversations = useMemo(() => {
    const filtered = conversations.filter((c) => {
      const archived = Boolean(c.archivedBy?.[myProfile.ownerId]);
      if (listFilter === 'archived') return archived;
      if (archived) return false;
      if (listFilter === 'groups') return c.kind === 'group';
      if (c.kind === 'group') return true;
      const peerUid = c.participantIds.find((id) => id !== myProfile.ownerId) || '';
      return !blockedSet.has(peerUid);
    });
    if (!qLower) return filtered;
    return smartFuzzySearch(qLower, filtered, (c) => {
      if (c.kind === 'group') {
        return [c.groupName || '', c.groupDescription || '', ...Object.values(c.participantUsernames || {})];
      }
      const peerUid = c.participantIds.find((id) => id !== myProfile.ownerId) || '';
      return [c.participantDisplayNames[peerUid] || '', c.participantUsernames[peerUid] || ''];
    }).all.map((r) => r.item);
  }, [conversations, myProfile.ownerId, blockedSet, qLower, listFilter]);

  const existingPeerSet = useMemo(() => {
    const s = new Set<string>();
    conversations.forEach((c) => {
      if (c.kind === 'group') return;
      const peerUid = c.participantIds.find((id) => id !== myProfile.ownerId);
      if (peerUid) s.add(peerUid);
    });
    return s;
  }, [conversations, myProfile.ownerId]);

  const friendsWithoutChat = useMemo(() => {
    const eligible = friendships.filter((f) => {
      const peerUid = f.memberIds.find((id) => id !== myProfile.ownerId) || '';
      return Boolean(peerUid) && !existingPeerSet.has(peerUid) && !blockedSet.has(peerUid);
    });
    if (!qLower) return eligible;
    return smartFuzzySearch(qLower, eligible, (f) => {
      const peerUid = f.memberIds.find((id) => id !== myProfile.ownerId) || '';
      return [f.memberDisplayNames[peerUid] || '', f.memberUsernames[peerUid] || ''];
    }).all.map((r) => r.item);
  }, [friendships, myProfile.ownerId, existingPeerSet, blockedSet, qLower]);

  const visibleSearchResults = useMemo(() => {
    if (!searchOutcome) return [];
    return searchOutcome.all.filter((r) => !blockedSet.has(r.item.ownerId));
  }, [searchOutcome, blockedSet]);

  const topSuggestion = useMemo(() => {
    if (!searchOutcome || !searchOutcome.didAutoCorrect) return null;
    const match = searchOutcome.suggestions.find((s) => !blockedSet.has(s.item.ownerId));
    return match?.item || null;
  }, [searchOutcome, blockedSet]);

  const handleStartChat = async (peerUid: string, peerUsername: string, peerDisplayName: string) => {
    const cid = await openOrCreateConversation(myProfile, peerUid, peerUsername, peerDisplayName);
    setUsernameQuery('');
    setListFilter('all');
    onSelectConv(cid);
  };

  const handleCreateGroup = async (params: {
    name: string;
    description: string;
    avatarPreset: string;
    members: Array<{ uid: string; username: string; displayName: string }>;
  }) => {
    const convId = await createGroupConversation({
      creator: myProfile,
      name: params.name,
      description: params.description,
      avatarPreset: params.avatarPreset,
      members: params.members,
    });
    setShowCreateGroup(false);
    setListFilter('all');
    onSelectConv(convId);
    flashNotice(`Created group "${params.name}"`);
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

  const notifyTyping = (value: string) => {
    if (!activeConv) return;
    const now = Date.now();
    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
    if (!value.trim()) {
      void setTypingStatus(activeConv.id, myProfile.ownerId, false);
      return;
    }
    if (now - lastTypingSentRef.current > 2400) {
      lastTypingSentRef.current = now;
      void setTypingStatus(activeConv.id, myProfile.ownerId, true);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      void setTypingStatus(activeConv.id, myProfile.ownerId, false);
    }, 3500);
  };

  const handleSend = async (
    media?: CommunityMediaItem[],
    chartShare?: PostChartMeta,
    poll?: PollData,
    tabShare?: TabShareMeta
  ) => {
    if (!activeConv) return;
    if (editingMsg && !media && !chartShare && !poll && !tabShare) {
      if (!draft.trim()) return;
      setSending(true);
      try {
        await editDirectMessage(activeConv.id, editingMsg.id, draft);
        setEditingMsg(null);
        setDraft('');
        flashNotice('Message edited');
      } finally {
        setSending(false);
      }
      return;
    }
    if (!draft.trim() && !media?.length && !chartShare && !poll && !tabShare) return;
    setSending(true);
    try {
      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
      await sendDirectMessage({
        convId: activeConv.id,
        sender: myProfile,
        recipientUid: !isGroup ? otherUid : undefined,
        recipientUids: isGroup ? activeConv.participantIds : undefined,
        text: draft,
        media,
        chartShare,
        poll,
        tabShare,
        disappearingTimer: activeConv.disappearingTimer,
        replyTo: replyTo
          ? {
              id: replyTo.id,
              text:
                replyTo.text ||
                (replyTo.poll ? `Poll: ${replyTo.poll.question}` : '') ||
                (replyTo.tabShare ? `Shared tab: ${replyTo.tabShare.label}` : 'Attachment'),
              sender: replyTo.senderUsername,
            }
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

  const handleAttachDocument = async (file: File | undefined) => {
    if (!file || !activeConv) return;
    setSending(true);
    try {
      const kind = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('audio/')
        ? 'audio'
        : 'file';
      const item = await uploadSharedMedia(
        file,
        file.name,
        kind,
        'restricted',
        activeConv.participantIds
      );
      await handleSend([item]);
      flashNotice(`Sent ${file.name}`);
    } catch (e) {
      flashNotice(e instanceof Error ? e.message : 'Could not send file.');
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

  const handleShareTabToChat = async (meta: TabShareMeta) => {
    if (!activeConv) return;
    await setConversationSharedTab(activeConv.id, meta);
    await handleSend(undefined, undefined, undefined, meta);
    flashNotice(`Shared ${meta.label} tab to chat`);
  };

  const openSharedTabBesideChat = (tabId: ShareableAppTabId) => {
    setSharedTabMode('app');
    setSharedTabId(tabId);
    setSharedTabOpen(true);
  };

  const handleCopyMessage = async (msg: DirectMessage) => {
    const content = msg.text || msg.poll?.question || msg.tabShare?.label || '';
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      flashNotice('Copied message');
    } catch {
      flashNotice('Could not copy message');
    }
  };

  const otherReadAt =
    !isGroup && activeConv?.readBy?.[otherUid] ? Date.parse(activeConv.readBy[otherUid]) : 0;

  return (
    <div className="h-full flex min-h-0 overflow-hidden relative">
      {/* ─── Left Pane: WhatsApp Chat List + Groups + Live Search ─── */}
      <aside
        className={`${
          activeConvId ? 'hidden md:flex' : 'flex'
        } ${
          sharedTabOpen ? 'hidden xl:flex xl:w-[300px]' : 'w-full md:w-[340px] lg:w-[368px]'
        } border-r mp-border-subtle flex-col mp-surface shrink-0 min-h-0`}
      >
        {/* Top bar */}
        <div className="h-14 px-4 mp-wa-header border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold tracking-tight mp-text leading-none">Chats</h2>
            <p className="text-[11px] mp-muted font-mono truncate mt-0.5">@{myProfile.username}</p>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowCreateGroup(true)}
              className="p-2 rounded-full mp-muted hover:mp-green hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
              title="New group chat"
              aria-label="New group chat"
            >
              <Users className="w-[17px] h-[17px]" />
            </button>
            <button
              type="button"
              onClick={handleCopyMyUsername}
              className="p-2 rounded-full mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
              title={`Copy @${myProfile.username}`}
              aria-label="Copy my username"
            >
              {copiedHandle ? (
                <Check className="w-[17px] h-[17px] mp-green" />
              ) : (
                <Copy className="w-[16px] h-[16px]" />
              )}
            </button>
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
              <UserPlus className="w-[17px] h-[17px]" />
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
              placeholder="Search chat, group, or @username…"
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

          {/* Filter chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['all', 'All'],
                ['groups', 'Groups'],
                ['friends', `Friends (${friendships.length})`],
                ['requests', incomingReqs.length > 0 ? `Requests (${incomingReqs.length})` : 'Requests'],
                ...(archivedCount > 0 ? [['archived', `Archived (${archivedCount})`]] : []),
              ] as Array<[ChatListFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setListFilter(id)}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                  listFilter === id
                    ? 'mp-green-bg mp-green-border border'
                    : 'mp-surface-2 mp-muted hover:mp-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {actionNotice && <div className="text-[11px] mp-green px-1">{actionNotice}</div>}
        </div>

        {/* Scrollable Rows */}
        <div className="flex-1 overflow-y-auto divide-y mp-border-subtle">
          {/* Live Directory Search Results */}
          {usernameQuery.trim() && (
            <div>
              <div className="px-4 py-2 text-[11px] font-medium mp-green mp-surface-2/60 flex items-center justify-between gap-2">
                <span className="truncate">
                  {topSuggestion
                    ? `Closest matches for “${usernameQuery.trim()}”`
                    : `Traders matching “${usernameQuery.trim()}”`}
                </span>
                {searchingUsers && <span className="mp-faint shrink-0">Searching…</span>}
              </div>

              {!searchingUsers && topSuggestion && (
                <button
                  type="button"
                  onClick={() => setUsernameQuery(`@${topSuggestion.username}`)}
                  className="w-full px-4 py-2 text-left text-xs mp-surface-2/40 hover:mp-surface-2 border-b mp-border-subtle flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 mp-green shrink-0" />
                  <span className="mp-muted">Did you mean</span>
                  <span className="font-semibold mp-green font-mono truncate">
                    @{topSuggestion.username}
                  </span>
                </button>
              )}

              {searchError && (
                <div className="px-4 py-2 text-[11px] mp-red-bg border-b mp-border-subtle flex items-center justify-between gap-2">
                  <span className="truncate">{searchError}</span>
                  <button type="button" onClick={retryPool} className="font-semibold underline shrink-0 cursor-pointer">
                    Retry
                  </button>
                </div>
              )}

              {!searchingUsers && visibleSearchResults.length === 0 ? (
                <div className="px-4 py-4 text-xs mp-muted">
                  No trader found for &ldquo;{usernameQuery.trim()}&rdquo;.
                </div>
              ) : (
                visibleSearchResults.map(({ item: trader }) => {
                  const isMe = trader.ownerId === myProfile.ownerId;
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
                        {isMe ? (
                          <span className="px-2 py-1 text-[11px] mp-faint font-mono">You</span>
                        ) : isFriend ? (
                          <button
                            type="button"
                            onClick={() =>
                              void handleStartChat(trader.ownerId, trader.username, trader.displayName)
                            }
                            className="px-3 py-1.5 rounded-lg mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                          >
                            Chat
                          </button>
                        ) : incoming ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAcceptRequest(incoming)}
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
                                onClick={() => void handleToggleFollow(trader)}
                                className="px-2 py-1 rounded-lg mp-surface-2 text-[11px] mp-muted hover:mp-text cursor-pointer"
                              >
                                {isFollowing ? 'Following' : 'Follow'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleSendFriendRequest(trader)}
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
                  No pending friend requests. Search an @username above to connect.
                </div>
              ) : (
                <>
                  {incomingReqs.map((r) => (
                    <div key={r.id} className="px-3.5 py-3 flex items-center gap-3">
                      <TraderAvatar displayName={r.fromDisplayName} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold mp-text truncate">{r.fromDisplayName}</div>
                        <div className="text-xs mp-muted truncate">@{r.fromUsername}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleAcceptRequest(r)}
                          className="p-2 rounded-full mp-green-bg mp-green-border border cursor-pointer"
                          title="Accept"
                        >
                          <Check className="w-3.5 h-3.5 mp-green" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void declineFriendRequest(r.id)}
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
                        <div className="text-[11px] mp-muted truncate">@{r.toUsername} · Sent</div>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* Active Chats & Groups */}
          {(listFilter === 'all' || listFilter === 'groups' || listFilter === 'archived') &&
            visibleConversations.map((c) => {
              const rowIsGroup = c.kind === 'group';
              const peerUid = !rowIsGroup
                ? c.participantIds.find((id) => id !== myProfile.ownerId) || ''
                : '';
              const title = rowIsGroup
                ? c.groupName || 'Group chat'
                : c.participantDisplayNames[peerUid] || c.participantUsernames[peerUid] || 'Friend';
              const peerHandle = !rowIsGroup ? c.participantUsernames[peerUid] || '' : '';
              const active = c.id === activeConvId;
              const isPinned = Boolean(c.pinnedBy?.[myProfile.ownerId]);
              const isMuted = Boolean(c.mutedBy?.[myProfile.ownerId]);
              const isArchived = Boolean(c.archivedBy?.[myProfile.ownerId]);
              const lastSentByMe = c.lastMessageSenderId === myProfile.ownerId;
              const lastAtMs = getMsgMillis(c.lastMessageAt);
              const myReadMs = c.readBy?.[myProfile.ownerId] ? Date.parse(c.readBy[myProfile.ownerId]) : 0;
              const unread = !active && !lastSentByMe && lastAtMs > 0 && lastAtMs > myReadMs;
              const peerReadIso = peerUid ? c.readBy?.[peerUid] : '';
              const seen =
                !rowIsGroup &&
                lastSentByMe &&
                peerReadIso &&
                Date.parse(peerReadIso) >= lastAtMs &&
                lastAtMs > 0;
              const typers = getActiveTypers(c, myProfile.ownerId, nowMs);

              return (
                <div
                  key={c.id}
                  onClick={() => onSelectConv(c.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectConv(c.id);
                    }
                  }}
                  className={`relative w-full text-left px-3.5 py-3 flex items-center gap-3 cursor-pointer transition-colors group ${
                    active ? 'mp-surface-2' : 'hover:mp-surface-2/60'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
                      style={{ backgroundColor: 'var(--mp-green)' }}
                    />
                  )}
                  <TraderAvatar
                    displayName={title}
                    preset={rowIsGroup ? c.groupAvatarPreset : 'emerald'}
                    size="lg"
                    ring={rowIsGroup}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[13.5px] truncate inline-flex items-center gap-1 ${
                          unread || active ? 'font-semibold mp-text' : 'font-medium mp-text'
                        }`}
                      >
                        {rowIsGroup && <Users className="w-3 h-3 mp-green shrink-0" />}
                        <span className="truncate">{title}</span>
                      </span>
                      <span
                        className={`text-[10.5px] font-mono tabular-nums shrink-0 ${
                          unread ? 'mp-green font-semibold' : 'mp-faint'
                        }`}
                      >
                        {formatRelativeTime(c.lastMessageAt || c.updatedAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5 min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        {typers.length > 0 ? (
                          <span className="text-[12px] mp-green font-medium truncate">
                            {rowIsGroup ? `${typers[0]} typing…` : 'typing…'}
                          </span>
                        ) : (
                          <>
                            {lastSentByMe && c.lastMessageText && (
                              <CheckCheck
                                className={`w-3.5 h-3.5 shrink-0 ${seen ? 'mp-wa-read' : 'mp-faint'}`}
                              />
                            )}
                            <span
                              className={`text-[12.5px] truncate ${
                                unread ? 'mp-text font-medium' : 'mp-muted'
                              }`}
                            >
                              {c.lastMessageText ||
                                (rowIsGroup ? `${c.participantIds.length} members` : `@${peerHandle}`)}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isPinned && <Pin className="w-3 h-3 mp-faint" />}
                        {isMuted && <BellOff className="w-3 h-3 mp-faint" />}
                        {unread && (
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: 'var(--mp-green)' }}
                          />
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleConversationFlag(
                              c.id,
                              myProfile.ownerId,
                              'archivedBy',
                              !isArchived
                            );
                          }}
                          className="hidden group-hover:inline-flex p-0.5 mp-faint hover:mp-text cursor-pointer"
                          title={isArchived ? 'Unarchive chat' : 'Archive chat'}
                          aria-label={isArchived ? 'Unarchive chat' : 'Archive chat'}
                        >
                          <Archive className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

          {/* Groups empty helper */}
          {listFilter === 'groups' && visibleConversations.length === 0 && (
            <div className="px-6 py-10 text-center space-y-3">
              <Users className="w-8 h-8 mp-faint mx-auto" />
              <p className="text-xs mp-muted leading-relaxed">
                Create a group chat for your trading squad, study circle, or session crew.
              </p>
              <button
                type="button"
                onClick={() => setShowCreateGroup(true)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--mp-green)' }}
              >
                New group chat
              </button>
            </div>
          )}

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
                  onClick={() => void handleStartChat(peerUid, peerHandle, peerName)}
                  className="w-full text-left px-3.5 py-3 flex items-center gap-3 hover:mp-surface-2/60 cursor-pointer transition-colors"
                >
                  <TraderAvatar displayName={peerName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium mp-text truncate">{peerName}</div>
                    <div className="text-[12px] mp-muted truncate">@{peerHandle} · Tap to chat</div>
                  </div>
                </button>
              );
            })}

          {/* Discoverable people right in Chats */}
          {listFilter === 'all' &&
            !usernameQuery.trim() &&
            (() => {
              const suggestedPeople = publicPool.filter(
                (t) =>
                  t.ownerId !== myProfile.ownerId &&
                  !blockedSet.has(t.ownerId) &&
                  !existingPeerSet.has(t.ownerId) &&
                  !friendSet.has(t.ownerId)
              );
              if (suggestedPeople.length === 0) return null;
              return (
                <div>
                  <div className="px-4 py-2 text-[10.5px] font-medium uppercase tracking-wider mp-faint mp-surface-2/40">
                    People in Community ({suggestedPeople.length})
                  </div>
                  {suggestedPeople.slice(0, 10).map((trader) => {
                    const hasOutgoing = outReqSet.has(trader.ownerId);
                    const incoming = inReqMap.get(trader.ownerId);
                    const busy = busyUid === trader.ownerId;
                    return (
                      <div
                        key={trader.ownerId}
                        className="px-3.5 py-2.5 flex items-center gap-3 hover:mp-surface-2/60 transition-colors"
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
                            size="md"
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-medium mp-text truncate flex items-center gap-1">
                            <span className="truncate">{trader.displayName}</span>
                            {trader.visibility === 'private' && (
                              <Lock className="w-3 h-3 mp-faint shrink-0" />
                            )}
                          </div>
                          <div className="text-[11.5px] mp-muted truncate">@{trader.username}</div>
                        </div>
                        {incoming ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAcceptRequest(incoming)}
                            className="px-2.5 py-1 rounded-lg mp-green-bg mp-green-border border text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            Accept
                          </button>
                        ) : hasOutgoing ? (
                          <span className="text-[11px] mp-faint shrink-0">Sent</span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSendFriendRequest(trader)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg mp-green-bg mp-green-border border text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            <UserPlus className="w-3 h-3" /> Add
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}

          {listFilter === 'all' &&
            !usernameQuery.trim() &&
            visibleConversations.length === 0 &&
            friendships.length === 0 &&
            publicPool.filter((t) => t.ownerId !== myProfile.ownerId && !blockedSet.has(t.ownerId))
              .length === 0 && (
              <div className="px-6 py-12 text-center space-y-2">
                <MessageCircle className="w-8 h-8 mp-faint mx-auto" />
                <p className="text-sm font-medium mp-text">No chats yet</p>
                <p className="text-xs mp-muted leading-relaxed">
                  Type an <span className="font-medium mp-text">@username</span> above or start a group chat.
                </p>
              </div>
            )}
        </div>
      </aside>

      {/* ─── Right Stage: Chat Pane + Optional Side-by-Side Shared Tab Dock ─── */}
      <div
        className={`${activeConvId ? 'flex' : 'hidden md:flex'} flex-1 min-w-0 min-h-0 ${
          sharedTabSwapped ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Chat Column */}
        <div
          className={`flex-1 flex flex-col min-w-0 min-h-0 ${
            sharedTabOpen ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!activeConv ? (
            <div className="flex-1 mp-wa-canvas flex flex-col items-center justify-center p-6 sm:p-10 text-center overflow-y-auto">
              <div className="w-full max-w-md space-y-6">
                <div className="space-y-2.5 flex flex-col items-center">
                  <MindpipWordmark size="md" />
                  <p className="text-[11px] uppercase tracking-[0.18em] font-medium mp-muted">
                    Community Desk · {marketSession.label}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => searchInputRef.current?.focus()}
                    className="w-full sm:w-auto flex items-center gap-2 px-4 py-2.5 rounded-full mp-surface border mp-border mp-shadow-sm text-left hover:mp-green-border transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4 mp-green shrink-0" />
                    <span className="text-[13px] mp-muted whitespace-nowrap">Find @username…</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateGroup(true)}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-[13px] font-semibold text-white cursor-pointer hover:opacity-95"
                    style={{ backgroundColor: 'var(--mp-green)' }}
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    <span>New group</span>
                  </button>
                </div>

                <div className="flex items-center justify-center gap-5 text-xs">
                  {onOpenUpdates && (
                    <button
                      type="button"
                      onClick={onOpenUpdates}
                      className="mp-muted hover:mp-green transition-colors cursor-pointer underline-offset-4 hover:underline"
                    >
                      Browse Feed
                    </button>
                  )}
                  {onOpenSessions && (
                    <button
                      type="button"
                      onClick={onOpenSessions}
                      className="mp-muted hover:mp-green transition-colors cursor-pointer underline-offset-4 hover:underline"
                    >
                      Trading Sessions
                    </button>
                  )}
                </div>

                <p className="text-[11px] mp-faint inline-flex items-center justify-center gap-1.5">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Your journal and account records stay private.</span>
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Conversation Header (NO video/voice call buttons) */}
              <div className="h-14 px-3.5 mp-wa-header border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSharedTabOpen(false);
                      setShowInfoDrawer(false);
                      onSelectConv(null);
                    }}
                    className="md:hidden p-1.5 rounded-full mp-muted hover:mp-text cursor-pointer"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInfoDrawer((v) => !v)}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <TraderAvatar
                      displayName={otherDisplayName}
                      preset={isGroup ? activeConv.groupAvatarPreset : 'emerald'}
                      size="md"
                      ring={isGroup}
                    />
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold mp-text truncate flex items-center gap-1.5">
                        <span className="truncate">{otherDisplayName}</span>
                        {activeConv.disappearingTimer && activeConv.disappearingTimer !== 'off' && (
                          <Clock
                            className="w-3 h-3 mp-green shrink-0"
                            aria-label={`Disappearing messages: ${activeConv.disappearingTimer}`}
                          />
                        )}
                      </div>
                      <div className="text-[11.5px] mp-muted truncate">
                        {activeTypers.length > 0 ? (
                          <span className="mp-green font-medium">
                            {isGroup
                              ? `${activeTypers.slice(0, 2).join(', ')} typing…`
                              : 'typing…'}
                          </span>
                        ) : isGroup ? (
                          `${activeConv.participantIds.length} member${
                            activeConv.participantIds.length === 1 ? '' : 's'
                          }`
                        ) : (
                          `@${otherUsername} · Friend`
                        )}
                      </div>
                    </div>
                  </button>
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
                        className="bg-transparent text-xs mp-text w-24 sm:w-36 focus:outline-none"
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
                      aria-label="Search messages"
                    >
                      <Search className="w-[18px] h-[18px]" />
                    </button>
                  )}

                  {/* Side-by-side Tab Sharing button */}
                  <button
                    type="button"
                    onClick={() => setSharedTabOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      sharedTabOpen
                        ? 'mp-green-bg mp-green'
                        : 'mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                    title="Share or dock a tab alongside chat"
                    aria-label="Share tab alongside chat"
                  >
                    <Columns2 className="w-[17px] h-[17px]" />
                    <span className="hidden sm:inline">Share tab</span>
                  </button>

                  {!isGroup && onInviteToSession && (
                    <button
                      type="button"
                      onClick={() => onInviteToSession(otherUid)}
                      className="p-2 rounded-full mp-muted hover:mp-green hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer hidden sm:inline-flex"
                      title="Start Trading Session"
                      aria-label="Start Trading Session"
                    >
                      <TrendingUp className="w-[17px] h-[17px]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowInfoDrawer((v) => !v)}
                    className={`p-2 rounded-full cursor-pointer transition-colors ${
                      showInfoDrawer
                        ? 'mp-green-bg mp-green'
                        : 'mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                    title={isGroup ? 'Group info & members' : 'Chat info, media & starred'}
                    aria-label="Chat info"
                  >
                    <Info className="w-[18px] h-[18px]" />
                  </button>
                </div>
              </div>

              {/* Pinned Message Banner */}
              {activeConv.pinnedMessageText && (
                <button
                  type="button"
                  onClick={() => activeConv.pinnedMessageId && jumpToMessage(activeConv.pinnedMessageId)}
                  className="px-4 py-1.5 mp-surface border-b mp-border-subtle flex items-center gap-2 text-xs mp-muted hover:mp-surface-2 text-left shrink-0 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5 mp-green shrink-0" />
                  <span className="truncate flex-1">{activeConv.pinnedMessageText}</span>
                </button>
              )}

              {/* Active Synced Shared Tab Banner */}
              {activeConv.activeSharedTab?.tabId && (
                <div className="px-4 py-1.5 mp-green-bg border-b mp-border-subtle flex items-center justify-between gap-2 text-xs shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Columns2 className="w-3.5 h-3.5 mp-green shrink-0" />
                    <span className="mp-text truncate">
                      <strong>@{activeConv.activeSharedTab.sharedByUsername || 'member'}</strong>{' '}
                      shared tab <strong>{activeConv.activeSharedTab.label}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openSharedTabBesideChat(activeConv.activeSharedTab!.tabId)}
                      className="text-[11px] font-semibold mp-green hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Open beside chat
                    </button>
                    <button
                      type="button"
                      onClick={() => void setConversationSharedTab(activeConv.id, null)}
                      className="mp-muted hover:mp-text cursor-pointer"
                      aria-label="Dismiss shared tab banner"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Wallpaper Message Stream */}
              <div className="flex-1 overflow-y-auto mp-wa-canvas px-4 sm:px-6 lg:px-10 py-4">
                {filteredMessages.length === 0 ? (
                  <div className="text-center py-8">
                    <span className="inline-block px-3.5 py-1.5 rounded-lg mp-wa-date-chip text-xs mp-muted">
                      {chatSearchTerm
                        ? 'No matching messages.'
                        : isGroup
                        ? 'Group is live. Share setups, polls, or dock a tab together.'
                        : 'Say hello to start your private chat.'}
                    </span>
                  </div>
                ) : (
                  filteredMessages.map((msg, idx) => {
                    const mine = msg.senderId === myProfile.ownerId;
                    const msgMs = getMsgMillis(msg.createdAt) || Date.now();
                    const prevMsg = idx > 0 ? filteredMessages[idx - 1] : null;
                    const prevMs = prevMsg ? getMsgMillis(prevMsg.createdAt) || Date.now() : 0;
                    const dayKey = getDayKey(msgMs);
                    const showDateDivider = !prevMsg || dayKey !== getDayKey(prevMs);
                    const isFirstInGroup = showDateDivider || prevMsg?.senderId !== msg.senderId;
                    const isRead = mine && !isGroup && otherReadAt > 0 && otherReadAt >= msgMs;
                    const isStarred = Boolean(msg.starredBy?.[myProfile.ownerId]);
                    const isHighlighted = highlightedMsgId === msg.id;

                    // Group reactions by emoji for WhatsApp-style counters
                    const groupedReactions = Object.entries(msg.reactions || {}).reduce<
                      Array<{ emoji: string; count: number; mine: boolean }>
                    >((acc, [uid, emoji]) => {
                      const found = acc.find((r) => r.emoji === emoji);
                      if (found) {
                        found.count += 1;
                        if (uid === myProfile.ownerId) found.mine = true;
                      } else {
                        acc.push({ emoji, count: 1, mine: uid === myProfile.ownerId });
                      }
                      return acc;
                    }, []);

                    return (
                      <div
                        key={msg.id}
                        ref={(el) => {
                          msgRefs.current[msg.id] = el;
                        }}
                      >
                        {showDateDivider && (
                          <div className="flex justify-center my-3">
                            <span className="px-3 py-1 rounded-lg mp-wa-date-chip text-[11px] font-medium mp-muted tabular-nums">
                              {formatDateDivider(msgMs)}
                            </span>
                          </div>
                        )}

                        <div
                          className={`flex mp-msg-enter ${mine ? 'justify-end' : 'justify-start'} ${
                            idx === 0 || showDateDivider ? '' : isFirstInGroup ? 'mt-2.5' : 'mt-1'
                          } ${groupedReactions.length > 0 ? 'pb-3' : ''}`}
                        >
                          <div
                            className={`relative max-w-[86%] sm:max-w-[74%] lg:max-w-[66%] px-3 py-1.5 rounded-xl group transition-shadow ${
                              mine
                                ? `mp-wa-bubble-out ${isFirstInGroup ? 'rounded-tr-none mp-wa-tail-out' : ''}`
                                : `mp-wa-bubble-in ${isFirstInGroup ? 'rounded-tl-none mp-wa-tail-in' : ''}`
                            } ${isHighlighted ? 'ring-2 ring-emerald-500' : ''}`}
                          >
                            {/* Sender name inside group chats */}
                            {isGroup && !mine && isFirstInGroup && (
                              <div className="text-[11px] font-semibold mp-green mb-0.5">
                                @{msg.senderUsername}
                              </div>
                            )}

                            {/* Forwarded label */}
                            {msg.forwarded && !msg.deleted && (
                              <div className="inline-flex items-center gap-1 text-[10.5px] italic opacity-70 mb-0.5">
                                <Forward className="w-3 h-3" />
                                <span>
                                  Forwarded{msg.forwardedFrom ? ` · @${msg.forwardedFrom}` : ''}
                                </span>
                              </div>
                            )}

                            {/* Reply preview (click jumps to target) */}
                            {msg.replyToText && !msg.deleted && (
                              <button
                                type="button"
                                onClick={() => msg.replyToId && jumpToMessage(msg.replyToId)}
                                className="w-full text-left mb-1.5 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-black/25 border-l-2 border-emerald-500/70 text-[11px] cursor-pointer hover:opacity-90"
                              >
                                <div className="font-semibold mp-green">@{msg.replyToSender}</div>
                                <div className="truncate opacity-80">{msg.replyToText}</div>
                              </button>
                            )}

                            {/* Deleted tombstone */}
                            {msg.deleted ? (
                              <div className="flex items-end gap-2">
                                <span className="text-[12.5px] italic opacity-65">
                                  This message was deleted
                                </span>
                                <span className="ml-auto shrink-0 text-[10px] mp-wa-meta tabular-nums">
                                  {formatBubbleTime(msg.createdAt)}
                                </span>
                              </div>
                            ) : (
                              <>
                                {/* Chart setup card */}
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

                                {/* Interactive Poll card */}
                                {msg.poll && (() => {
                                  const totalVotes = msg.poll.options.reduce(
                                    (sum, opt) => sum + opt.votes.length,
                                    0
                                  );
                                  return (
                                    <div className="mb-1.5 min-w-[210px] sm:min-w-[250px] space-y-2 py-0.5">
                                      <div className="flex items-start gap-1.5">
                                        <BarChart2 className="w-4 h-4 mp-green shrink-0 mt-0.5" />
                                        <div>
                                          <div className="text-[13px] font-semibold leading-snug">
                                            {msg.poll.question}
                                          </div>
                                          <div className="text-[10.5px] opacity-65">
                                            {msg.poll.multiSelect ? 'Select one or more' : 'Select one'} ·{' '}
                                            {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="space-y-1.5">
                                        {msg.poll.options.map((opt) => {
                                          const voted = opt.votes.includes(myProfile.ownerId);
                                          const pct = totalVotes
                                            ? Math.round((opt.votes.length / totalVotes) * 100)
                                            : 0;
                                          return (
                                            <button
                                              key={opt.id}
                                              type="button"
                                              onClick={() =>
                                                void voteOnPoll(
                                                  activeConv.id,
                                                  msg,
                                                  myProfile.ownerId,
                                                  opt.id
                                                )
                                              }
                                              className="w-full text-left rounded-lg bg-black/5 dark:bg-black/25 overflow-hidden relative px-2.5 py-1.5 cursor-pointer hover:opacity-95"
                                            >
                                              <span
                                                aria-hidden="true"
                                                className="absolute inset-y-0 left-0 transition-all duration-300"
                                                style={{
                                                  width: `${pct}%`,
                                                  backgroundColor: voted
                                                    ? 'rgba(16, 185, 129, 0.35)'
                                                    : 'rgba(148, 163, 184, 0.22)',
                                                }}
                                              />
                                              <div className="relative flex items-center justify-between gap-2 text-xs">
                                                <span className="inline-flex items-center gap-1.5 min-w-0">
                                                  <span
                                                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                                      voted
                                                        ? 'border-emerald-500 bg-emerald-500 text-white'
                                                        : 'border-current/40'
                                                    }`}
                                                  >
                                                    {voted && <Check className="w-2.5 h-2.5" />}
                                                  </span>
                                                  <span className="truncate font-medium">{opt.text}</span>
                                                </span>
                                                <span className="font-mono text-[10.5px] opacity-80 tabular-nums shrink-0">
                                                  {pct}%
                                                </span>
                                              </div>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* Shared Tab Card */}
                                {msg.tabShare && (
                                  <div className="mb-1.5 rounded-xl bg-black/5 dark:bg-black/25 p-2.5 flex items-center justify-between gap-3 min-w-[210px]">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div className="w-8 h-8 rounded-lg mp-green-bg flex items-center justify-center shrink-0">
                                        <Columns2 className="w-4 h-4 mp-green" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold truncate">
                                          {msg.tabShare.label} tab
                                        </div>
                                        <div className="text-[10.5px] opacity-70 truncate">
                                          Shared for side-by-side view
                                        </div>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => openSharedTabBesideChat(msg.tabShare!.tabId)}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer shrink-0"
                                      style={{ backgroundColor: 'var(--mp-green)' }}
                                    >
                                      Open
                                    </button>
                                  </div>
                                )}

                                {/* Media attachments (images, voice notes, documents) */}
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
                                    ) : m.kind === 'audio' ? (
                                      <SharedMediaAudio item={m} />
                                    ) : (
                                      <SharedMediaFile item={m} />
                                    )}
                                  </div>
                                ))}

                                {/* Formatted text + meta */}
                                <div className="flex items-end gap-2">
                                  {msg.text && (
                                    <p className="text-[13.5px] whitespace-pre-wrap leading-[1.42] break-words">
                                      <MessageTextFormatted text={msg.text} />
                                    </p>
                                  )}
                                  <span className="ml-auto shrink-0 inline-flex items-center gap-1 text-[10px] mp-wa-meta tabular-nums translate-y-0.5">
                                    {msg.editedAt && <span className="italic">edited</span>}
                                    {isStarred && <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />}
                                    {msg.pinned && <Pin className="w-2.5 h-2.5 mp-green" />}
                                    <span>{formatBubbleTime(msg.createdAt)}</span>
                                    {mine && (
                                      <CheckCheck
                                        className={`w-3.5 h-3.5 ${isRead ? 'mp-wa-read' : ''}`}
                                      />
                                    )}
                                  </span>
                                </div>
                              </>
                            )}

                            {/* Grouped reaction pills */}
                            {groupedReactions.length > 0 && (
                              <div
                                className={`absolute -bottom-2.5 ${
                                  mine ? 'left-2' : 'right-2'
                                } flex items-center gap-1 px-1.5 py-0.5 rounded-full mp-surface border mp-border text-[11px] mp-shadow-sm`}
                              >
                                {groupedReactions.map((r) => (
                                  <button
                                    key={r.emoji}
                                    type="button"
                                    onClick={() =>
                                      void toggleMessageReaction(
                                        activeConv.id,
                                        msg,
                                        myProfile.ownerId,
                                        r.emoji
                                      )
                                    }
                                    className={`inline-flex items-center gap-0.5 cursor-pointer ${
                                      r.mine ? 'font-bold mp-green' : ''
                                    }`}
                                  >
                                    <span>{r.emoji}</span>
                                    {r.count > 1 && (
                                      <span className="text-[9.5px] tabular-nums">{r.count}</span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Hover Quick Actions */}
                            {!msg.deleted && (
                              <div
                                className={`hidden group-hover:flex items-center gap-0.5 px-1.5 py-0.5 rounded-full mp-surface border mp-border mp-shadow-sm absolute -top-3.5 ${
                                  mine ? 'right-1' : 'left-1'
                                } z-10`}
                              >
                                {QUICK_REACTIONS.slice(0, 4).map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() =>
                                      void toggleMessageReaction(
                                        activeConv.id,
                                        msg,
                                        myProfile.ownerId,
                                        emoji
                                      )
                                    }
                                    className="text-xs px-0.5 rounded-full hover:mp-surface-2 cursor-pointer"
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
                                  onClick={() => setForwardingMsg(msg)}
                                  className="p-1 mp-muted hover:mp-text cursor-pointer"
                                  title="Forward"
                                >
                                  <Forward className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void toggleStarDirectMessage(
                                      activeConv.id,
                                      msg,
                                      myProfile.ownerId
                                    )
                                  }
                                  className={`p-1 cursor-pointer ${
                                    isStarred ? 'text-amber-500' : 'mp-muted hover:mp-text'
                                  }`}
                                  title={isStarred ? 'Unstar' : 'Star message'}
                                >
                                  <Star className={`w-3 h-3 ${isStarred ? 'fill-current' : ''}`} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void togglePinDirectMessage(activeConv.id, msg)}
                                  className="p-1 mp-muted hover:mp-text cursor-pointer"
                                  title={msg.pinned ? 'Unpin' : 'Pin'}
                                >
                                  <Pin className="w-3 h-3" />
                                </button>
                                {msg.text && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyMessage(msg)}
                                    className="p-1 mp-muted hover:mp-text cursor-pointer"
                                    title="Copy text"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                                {mine && msg.text && !msg.poll && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMsg(msg);
                                      setReplyTo(null);
                                      setDraft(msg.text);
                                      draftInputRef.current?.focus();
                                    }}
                                    className="p-1 mp-muted hover:mp-text cursor-pointer"
                                    title="Edit message"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                )}
                                {mine && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void softDeleteDirectMessage(activeConv.id, msg.id)
                                    }
                                    className="p-1 mp-muted hover:mp-red cursor-pointer"
                                    title="Delete for everyone"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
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
                {editingMsg && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl mp-surface text-xs mp-muted border-l-2 border-emerald-500">
                    <span className="truncate">
                      <strong className="mp-green">Editing message:</strong> {editingMsg.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsg(null);
                        setDraft('');
                      }}
                      className="cursor-pointer mp-muted hover:mp-text"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {replyTo && !editingMsg && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl mp-surface text-xs mp-muted border-l-2 border-emerald-500">
                    <span className="truncate">
                      Replying to <strong className="mp-green">@{replyTo.senderUsername}</strong>:{' '}
                      {replyTo.text || replyTo.poll?.question || 'Attachment'}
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
                        void handleSend(undefined, {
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

                {showEmojiBar && (
                  <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 rounded-xl mp-surface border mp-border-subtle">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => `${prev}${emoji}`);
                          draftInputRef.current?.focus();
                        }}
                        className="w-8 h-8 rounded-lg hover:mp-surface-2 flex items-center justify-center text-base cursor-pointer transition-colors"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {showPromptsBar && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl mp-surface border mp-border-subtle">
                    <span className="text-[10.5px] mp-faint mr-1">Prompts:</span>
                    {TRADER_PROMPTS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => insertDraftText(p.text)}
                        className="px-2.5 py-1 rounded-lg mp-surface-2 text-[11px] font-medium mp-text hover:mp-green-bg transition-colors cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="relative flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowToolsMenu((v) => !v)}
                    className={`p-2 rounded-full cursor-pointer shrink-0 transition-colors ${
                      showToolsMenu || showEmojiBar || showPromptsBar || showChartForm
                        ? 'mp-green-bg mp-green'
                        : 'mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                    title="Message tools"
                    aria-label="Message tools"
                  >
                    <Plus
                      className={`w-[19px] h-[19px] transition-transform ${
                        showToolsMenu ? 'rotate-45' : ''
                      }`}
                    />
                  </button>

                  {showToolsMenu && (
                    <div className="absolute bottom-12 left-0 z-20 p-1.5 rounded-xl mp-surface border mp-border mp-shadow flex flex-col gap-0.5 min-w-[180px]">
                      <button
                        type="button"
                        onClick={() => {
                          setShowEmojiBar((v) => !v);
                          setShowPromptsBar(false);
                          setShowChartForm(false);
                          setShowToolsMenu(false);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                      >
                        <Smile className="w-3.5 h-3.5 mp-green" /> Emoji picker
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowPollModal(true);
                          setShowToolsMenu(false);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                      >
                        <BarChart2 className="w-3.5 h-3.5 mp-green" /> Create poll
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowChartForm((v) => !v);
                          setShowEmojiBar(false);
                          setShowPromptsBar(false);
                          setShowToolsMenu(false);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                      >
                        <TrendingUp className="w-3.5 h-3.5 mp-green" /> Chart setup card
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowPromptsBar((v) => !v);
                          setShowEmojiBar(false);
                          setShowChartForm(false);
                          setShowToolsMenu(false);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                      >
                        <Sparkles className="w-3.5 h-3.5 mp-green" /> Trading prompts
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          const opt = SHAREABLE_TAB_OPTIONS[0];
                          setSharedTabMode('app');
                          setSharedTabId(opt.id);
                          setSharedTabOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                      >
                        <Columns2 className="w-3.5 h-3.5 mp-green" /> Share tab beside chat
                      </button>
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left">
                        <Paperclip className="w-3.5 h-3.5 mp-green" /> Attach document
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            void handleAttachDocument(e.target.files?.[0]);
                            e.target.value = '';
                            setShowToolsMenu(false);
                          }}
                        />
                      </label>
                    </div>
                  )}

                  <label
                    className="p-2 rounded-full mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0 transition-colors"
                    title="Attach screenshot or photo"
                  >
                    <ImageIcon className="w-[19px] h-[19px]" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleAttachImage(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <input
                    ref={draftInputRef}
                    type="text"
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (!editingMsg) notifyTyping(e.target.value);
                    }}
                    onBlur={() => {
                      if (activeConv && !editingMsg) {
                        void setTypingStatus(activeConv.id, myProfile.ownerId, false);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder={
                      editingMsg
                        ? 'Edit message…'
                        : 'Type a message (*bold*, _italic_, ~strike~)'
                    }
                    className="flex-1 min-w-0 px-4 py-2.5 rounded-full mp-surface text-[13.5px] mp-text placeholder:mp-faint focus:outline-none focus:ring-1 focus:ring-emerald-600/40"
                  />
                  {draft.trim() || editingMsg ? (
                    <button
                      type="button"
                      disabled={sending || !draft.trim()}
                      onClick={() => void handleSend()}
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 transition-transform active:scale-95"
                      style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                      aria-label={editingMsg ? 'Save edit' : 'Send message'}
                    >
                      {editingMsg ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                    </button>
                  ) : (
                    <SimpleVoiceRecorderButton onRecorded={handleVoice} disabled={sending} label="" />
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Optional Chat / Group Info Drawer */}
        {showInfoDrawer && activeConv && !sharedTabOpen && (
          <div className="absolute inset-0 z-30 md:static md:z-auto flex justify-end bg-black/40 md:bg-transparent">
            <ChatInfoDrawer
              conv={activeConv}
              myProfile={myProfile}
              messages={messages}
              directoryTraders={publicPool}
              friendships={friendships}
              onClose={() => setShowInfoDrawer(false)}
              onJumpToMessage={(msgId) => {
                setShowInfoDrawer(false);
                jumpToMessage(msgId);
              }}
              onLeftGroup={() => {
                setShowInfoDrawer(false);
                onSelectConv(null);
              }}
              onViewProfile={(t) => onViewProfile?.(t)}
              onOpenLightbox={(url, item) =>
                setLightbox({
                  url,
                  meta: communityMediaToAttachmentMeta(item),
                  label: item.name,
                })
              }
            />
          </div>
        )}

        {/* Side-by-Side Shared App Tab Dock */}
        {sharedTabOpen && activeConv && (
          <SharedTabDock
            activeTabId={sharedTabId}
            mode={sharedTabMode}
            myProfile={myProfile}
            posts={posts}
            following={following}
            friendships={friendships}
            incomingReqs={incomingReqs}
            outgoingReqs={outgoingReqs}
            blocked={blocked}
            savedPosts={savedPosts}
            communities={communities}
            sessions={sessions}
            isAdmin={isAdmin}
            expanded={sharedTabExpanded}
            onSelectTab={(id) => {
              setSharedTabMode('app');
              setSharedTabId(id);
            }}
            onShareToChat={(meta) => void handleShareTabToChat(meta)}
            onToggleExpand={() => setSharedTabExpanded((v) => !v)}
            onSwapSide={() => setSharedTabSwapped((v) => !v)}
            onClose={() => setSharedTabOpen(false)}
            onSelectAuthor={(uid) => onSelectAuthor?.(uid)}
            onStartMessage={(u, h, n) => void handleStartChat(u, h, n)}
            onViewProfile={(t) => onViewProfile?.(t)}
          />
        )}
      </div>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <CreateGroupModal
          myProfile={myProfile}
          friendships={friendships}
          directoryTraders={publicPool}
          onCreated={handleCreateGroup}
          onClose={() => setShowCreateGroup(false)}
        />
      )}

      {/* Create Poll Modal */}
      {showPollModal && activeConv && (
        <CreatePollModal
          onSubmit={async (poll) => {
            await handleSend(undefined, undefined, poll);
          }}
          onClose={() => setShowPollModal(false)}
        />
      )}

      {/* Forward Message Modal */}
      {forwardingMsg && (
        <ForwardMessageModal
          conversations={conversations}
          myUid={myProfile.ownerId}
          onForward={async (targetConv) => {
            await forwardDirectMessage(targetConv, myProfile, forwardingMsg);
            flashNotice('Message forwarded');
          }}
          onClose={() => setForwardingMsg(null)}
        />
      )}

      {lightbox && (
        <ScreenshotLightbox items={[lightbox]} initialIndex={0} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}
