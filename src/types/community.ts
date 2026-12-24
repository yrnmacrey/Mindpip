import type { AttachmentMeta } from './mindpip';

export type CommunityTab =
  | 'feed'
  | 'explore'
  | 'friends'
  | 'messages'
  | 'sessions'
  | 'communities'
  | 'profile'
  | 'admin_users';

export type ProfileVisibility = 'public' | 'private';
export type PostVisibility = 'public' | 'friends' | 'community';
export type PostCategory =
  | 'analysis'
  | 'chart'
  | 'recap'
  | 'psychology'
  | 'education'
  | 'strategy'
  | 'voice'
  | 'video'
  | 'discussion';

export type FeedFilter =
  | 'for_you'
  | 'following'
  | 'friends'
  | 'educational'
  | 'discussions'
  | 'saved';

export interface CommunityMediaItem {
  id: string;
  mediaKey: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'audio' | 'video' | 'file';
  durationSec?: number;
  caption?: string;
}

export interface CommunityProfile {
  ownerId: string;
  username: string; // Display case preserved
  usernameLower: string; // Strictly lowercase for uniqueness & search
  displayName: string;
  bio: string;
  avatarUrl?: string; // Data URL or preset key or https URL
  avatarPreset?: string;
  favoriteInstruments: string[];
  tradingInterests: string[];
  tradingStyle: string;
  visibility: ProfileVisibility;
  followersCount: number;
  followingCount: number;
  friendsCount: number;
  postsCount: number;
  lastActiveAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsernameReservation {
  ownerId: string;
  username: string;
  usernameLower: string;
  createdAt?: unknown;
}

export interface PostChartMeta {
  instrument?: string;
  timeframe?: string;
  bias?: 'Bullish' | 'Bearish' | 'Neutral' | 'Range';
  areaOfInterest?: string;
  invalidation?: string;
  sessionSourceId?: string;
  sessionSourceTitle?: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatar?: string;
  authorAvatarPreset?: string;
  category: PostCategory;
  visibility: PostVisibility;
  communityId?: string;
  communityName?: string;
  title?: string;
  body: string;
  tags: string[];
  media: CommunityMediaItem[];
  videoUrl?: string;
  chartMeta?: PostChartMeta;
  repostOfId?: string;
  repostOfAuthorUsername?: string;
  repostOfSnippet?: string;
  sourceJournalTitle?: string;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  pinned?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarPreset?: string;
  body: string;
  parentCommentId?: string;
  replyToUsername?: string;
  createdAt?: unknown;
}

export interface SavedPostItem {
  postId: string;
  collectionName: string;
  savedAt?: unknown;
}

export interface FollowEdge {
  id: string; // {followerId}_{followeeId}
  followerId: string;
  followeeId: string;
  followerUsername?: string;
  followeeUsername?: string;
  createdAt?: unknown;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export interface FriendRequest {
  id: string;
  fromUid: string;
  fromUsername: string;
  fromDisplayName: string;
  toUid: string;
  toUsername: string;
  toDisplayName: string;
  status: FriendRequestStatus;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Friendship {
  id: string; // sorted {uidA}_{uidB}
  memberIds: string[]; // sorted [uidA, uidB]
  memberUsernames: Record<string, string>;
  memberDisplayNames: Record<string, string>;
  createdAt?: unknown;
}

export interface BlockEdge {
  blockedUid: string;
  blockedUsername: string;
  createdAt?: unknown;
}

export type DisappearingTimer = 'off' | '24h' | '7d' | '90d';

export type ShareableAppTabId =
  | 'feed'
  | 'communities'
  | 'explore'
  | 'sessions'
  | 'journal'
  | 'overview'
  | 'calendar'
  | 'psychology'
  | 'analytics'
  | 'checklists'
  | 'weekly'
  | 'guardrails'
  | 'strategies';

export interface TabShareMeta {
  tabId: ShareableAppTabId;
  label: string;
  scope: 'community' | 'workspace';
  note?: string;
  sharedByUid?: string;
  sharedByUsername?: string;
  updatedAt?: string;
}

export interface PollOption {
  id: string;
  text: string;
  votes: string[]; // uids
}

export interface PollData {
  question: string;
  options: PollOption[];
  multiSelect?: boolean;
  closed?: boolean;
}

export interface Conversation {
  id: string; // dm_{uidA}_{uidB} for DMs, grp_{id} for group chats
  kind?: 'dm' | 'group';
  groupName?: string;
  groupDescription?: string;
  groupAvatarPreset?: string;
  adminIds?: string[];
  createdBy?: string;
  participantIds: string[];
  participantUsernames: Record<string, string>;
  participantDisplayNames: Record<string, string>;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt?: unknown;
  pinnedMessageId?: string;
  pinnedMessageText?: string;
  readBy: Record<string, string>; // uid -> ISO timestamp
  mutedBy?: Record<string, boolean>;
  archivedBy?: Record<string, boolean>;
  pinnedBy?: Record<string, boolean>;
  typingBy?: Record<string, number>; // uid -> epoch ms
  disappearingTimer?: DisappearingTimer;
  activeSharedTab?: TabShareMeta;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderUsername: string;
  text: string;
  media?: CommunityMediaItem[];
  chartShare?: PostChartMeta;
  poll?: PollData;
  tabShare?: TabShareMeta;
  replyToId?: string;
  replyToText?: string;
  replyToSender?: string;
  reactions: Record<string, string>; // uid -> emoji
  starredBy?: Record<string, boolean>; // uid -> true
  pinned?: boolean;
  editedAt?: string;
  deleted?: boolean;
  forwarded?: boolean;
  forwardedFrom?: string;
  expiresAt?: string;
  createdAt?: unknown;
}

export type TradingSessionStatus = 'active' | 'ended';
export type SessionRole = 'host' | 'co_host' | 'participant';

export interface TradingSessionRoom {
  id: string;
  title: string;
  description: string;
  instrument: string;
  marketSession: 'Asian' | 'London' | 'New York' | 'London-NY Overlap' | 'Custom';
  hostId: string;
  hostUsername: string;
  participantIds: string[];
  invitedIds: string[];
  roles: Record<string, SessionRole>;
  participantNames: Record<string, string>;
  participantUsernames: Record<string, string>;
  status: TradingSessionStatus;
  marketBias?: string;
  areasOfInterest?: string;
  entryConditions?: string;
  invalidationConditions?: string;
  observations?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  endedAt?: unknown;
}

export interface SessionInvite {
  id: string; // uid of invitee
  sessionId: string;
  sessionTitle: string;
  fromUid: string;
  fromUsername: string;
  toUid: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SessionMsgKind = 'chat' | 'bias' | 'aoi' | 'entry' | 'invalidation' | 'observation' | 'chart' | 'voice';

export interface SessionMessage {
  id: string;
  sessionId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  kind: SessionMsgKind;
  text: string;
  media?: CommunityMediaItem[];
  createdAt?: unknown;
}

export interface SessionChecklistItem {
  id: string;
  sessionId: string;
  label: string;
  category: 'structure' | 'setup' | 'plan' | 'risk' | 'psychology';
  createdBy: string;
  createdByUsername: string;
  order: number;
  createdAt?: unknown;
}

export interface SessionChecklistAck {
  uid: string;
  username: string;
  displayName: string;
  itemStates: Record<string, boolean>; // itemId -> checked
  updatedAt?: unknown;
}

export interface VoiceSignalDoc {
  id: string;
  fromUid: string;
  fromUsername: string;
  toUid: string; // 'all' for join/leave presence, specific uid for offer/answer/ice
  kind: 'join' | 'leave' | 'offer' | 'answer' | 'ice';
  payload: string; // JSON-encoded SDP / ICE candidate
  createdAt?: unknown;
}

export type CommunityVisibility = 'public' | 'private';
export type CommunityRole = 'owner' | 'mod' | 'member';

export interface PinnedResource {
  id: string;
  title: string;
  note: string;
  url?: string;
  pinnedBy: string;
  pinnedAt: string;
}

export interface CommunityGroup {
  id: string;
  name: string;
  slug: string;
  description: string;
  topic: string;
  visibility: CommunityVisibility;
  ownerId: string;
  ownerUsername: string;
  memberCount: number;
  memberIds: string[]; // capped snapshot or primary membership checked via /members/{uid}
  pinnedResources: PinnedResource[];
  rulesText?: string;
  accentColor: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityMember {
  uid: string;
  username: string;
  displayName: string;
  role: CommunityRole;
  muted?: boolean;
  joinedAt?: unknown;
}

export interface CommunityGroupMessage {
  id: string;
  communityId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  text: string;
  pinned?: boolean;
  media?: CommunityMediaItem[];
  createdAt?: unknown;
}

export type NotificationKind =
  | 'friend_request'
  | 'friend_accepted'
  | 'new_follower'
  | 'post_like'
  | 'post_comment'
  | 'comment_reply'
  | 'repost'
  | 'new_message'
  | 'session_invite'
  | 'session_activity'
  | 'community_activity';

export interface CommunityNotification {
  id: string;
  toUid: string;
  fromUid: string;
  fromUsername: string;
  kind: NotificationKind;
  title: string;
  body: string;
  targetTab: CommunityTab;
  targetId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface NotificationPrefs {
  ownerId: string;
  friendRequests: boolean;
  followers: boolean;
  likesAndComments: boolean;
  messages: boolean;
  sessions: boolean;
  communities: boolean;
  updatedAt?: unknown;
}

export interface ContentReport {
  id: string;
  reporterId: string;
  reporterUsername: string;
  targetType: 'post' | 'comment' | 'user' | 'message' | 'community' | 'session';
  targetId: string;
  reason: string;
  details?: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}

export function communityMediaToAttachmentMeta(item: CommunityMediaItem): AttachmentMeta {
  return {
    id: item.id,
    name: item.name,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    addedAt: new Date().toISOString(),
    caption: item.caption,
    vaultKey: item.mediaKey,
  };
}

export const AVATAR_PRESETS = [
  { id: 'slate', label: 'Slate', bg: 'bg-slate-600' },
  { id: 'emerald', label: 'Emerald', bg: 'bg-emerald-600' },
  { id: 'amber', label: 'Amber', bg: 'bg-amber-600' },
  { id: 'indigo', label: 'Indigo', bg: 'bg-indigo-600' },
  { id: 'rose', label: 'Rose', bg: 'bg-rose-600' },
  { id: 'cyan', label: 'Cyan', bg: 'bg-cyan-600' },
] as const;

export const TRADING_STYLES = [
  'Price Action',
  'Swing Trading',
  'Day Trading',
  'Scalping',
  'Smart Money / ICT',
  'Supply & Demand',
  'Trend Following',
  'Position Trading',
  'Macro / Fundamental',
] as const;

export const SUGGESTED_INSTRUMENTS = [
  'XAU/USD',
  'EUR/USD',
  'GBP/USD',
  'USD/JPY',
  'GBP/JPY',
  'NAS100',
  'US30',
  'SPX500',
  'BTC/USD',
  'ETH/USD',
  'AUD/USD',
  'USD/CAD',
] as const;

export const DEFAULT_SESSION_CHECKLIST: Array<{ label: string; category: SessionChecklistItem['category'] }> = [
  { label: 'Is higher-timeframe market structure clear?', category: 'structure' },
  { label: 'Is the setup valid against our agreed criteria?', category: 'setup' },
  { label: 'Is the trade aligned with the trading plan?', category: 'plan' },
  { label: 'Has entry confirmation actually appeared?', category: 'setup' },
  { label: 'Is the invalidation point clearly defined?', category: 'risk' },
  { label: 'Is position risk within maximum tolerance?', category: 'risk' },
  { label: 'Is everyone calm, rested, and free of revenge urge?', category: 'psychology' },
];

export const DEFAULT_COMMUNITIES_CATALOG: Array<{
  slug: string;
  name: string;
  topic: string;
  description: string;
  accentColor: string;
}> = [
  {
    slug: 'gold-traders',
    name: 'Gold Traders',
    topic: 'XAU/USD',
    description: 'Focused discussions on XAU/USD market structure, liquidity sweeps, and session timing.',
    accentColor: '#d97706',
  },
  {
    slug: 'eurusd-traders',
    name: 'EUR/USD Traders',
    topic: 'EUR/USD',
    description: 'London and New York analysis, DXY correlation, and clean execution recaps on Fiber.',
    accentColor: '#2563eb',
  },
  {
    slug: 'forex-beginners',
    name: 'Forex Beginners',
    topic: 'Education',
    description: 'Supportive room for building journaling habits, risk literacy, and foundational chart reading.',
    accentColor: '#089981',
  },
  {
    slug: 'price-action',
    name: 'Price Action',
    topic: 'Methodology',
    description: 'Pure chart structure, order blocks, break-of-structure reviews, and annotated before/after setups.',
    accentColor: '#7c3aed',
  },
  {
    slug: 'trading-psychology',
    name: 'Trading Psychology',
    topic: 'Mindset',
    description: 'Honest reflections on patience, tilt prevention, loss acceptance, and process consistency.',
    accentColor: '#0d9488',
  },
  {
    slug: 'scalping',
    name: 'Scalping',
    topic: 'Lower Timeframe',
    description: 'Fast-execution discipline, session cutoffs, and managing emotional fatigue on LTF charts.',
    accentColor: '#e11d48',
  },
  {
    slug: 'swing-trading',
    name: 'Swing Trading',
    topic: 'Higher Timeframe',
    description: 'Sunday preparation, multi-day patience, and holding winners without micromanaging.',
    accentColor: '#4f46e5',
  },
  {
    slug: 'risk-management',
    name: 'Risk Management',
    topic: 'Capital Protection',
    description: 'Position sizing, drawdown protocols, R-multiple thinking, and guardrail design.',
    accentColor: '#059669',
  },
];
