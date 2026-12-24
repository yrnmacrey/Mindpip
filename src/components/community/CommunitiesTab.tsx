import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Compass,
  Globe,
  Hash,
  Loader2,
  Lock,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  communityMediaToAttachmentMeta,
  DEFAULT_COMMUNITIES_CATALOG,
  type CommunityGroup,
  type CommunityGroupMessage,
  type CommunityMediaItem,
  type CommunityMember,
  type CommunityPost,
  type CommunityProfile,
  type SavedPostItem,
} from '../../types/community';
import {
  addPinnedCommunityResource,
  createCommunityGroup,
  ensureTopicCommunity,
  formatRelativeTime,
  joinCommunity,
  leaveCommunity,
  sendCommunityMessage,
  subscribeCommunityMembers,
  subscribeCommunityMessages,
  subscribeCommunityPosts,
} from '../../lib/communityService';
import { auth, makeId } from '../../lib/firebase';
import { ScreenshotLightbox, type LightboxItem } from '../ScreenshotLightbox';
import { PostCard, PostComposer } from './HomeFeedTab';

function getGroupMsgMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && 'toMillis' in (ts as Record<string, unknown>)) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function getGroupDayKey(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatGroupDateDivider(ms: number): string {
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

function pickTopicIcon(topic: string) {
  const t = topic.toLowerCase();
  if (t.includes('psych') || t.includes('mind')) return Compass;
  if (t.includes('risk')) return ShieldCheck;
  if (t.includes('beginner') || t.includes('learn') || t.includes('edu')) return BookOpen;
  if (t.includes('price') || t.includes('gold') || t.includes('scalp') || t.includes('swing') || t.includes('eur')) {
    return TrendingUp;
  }
  return Hash;
}

type DirectoryEntry =
  | {
      kind: 'live';
      id: string;
      slug: string;
      name: string;
      topic: string;
      description: string;
      visibility: 'public' | 'private';
      accentColor: string;
      memberCount: number;
      isMember: boolean;
      group: CommunityGroup;
    }
  | {
      kind: 'starter';
      id: string;
      slug: string;
      name: string;
      topic: string;
      description: string;
      visibility: 'public';
      accentColor: string;
      memberCount: number;
      isMember: false;
    };

export function CommunitiesTab({
  profile,
  communities,
  savedPosts,
  onSelectAuthor,
}: {
  profile: CommunityProfile;
  communities: CommunityGroup[];
  savedPosts: SavedPostItem[];
  onSelectAuthor: (uid: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'chat' | 'posts' | 'resources' | 'members'>('chat');
  const [filter, setFilter] = useState<'all' | 'joined'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [chatMsgs, setChatMsgs] = useState<CommunityGroupMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [resTitle, setResTitle] = useState('');
  const [resNote, setResNote] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null);
  const [commError, setCommError] = useState<string | null>(null);
  const [commNotice, setCommNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const activeGroup = communities.find((g) => g.id === selectedId) || null;
  const isMember = Boolean(activeGroup?.memberIds?.includes(profile.ownerId));
  const myMemberDoc = members.find((m) => m.uid === profile.ownerId);
  const isMod = Boolean(
    activeGroup &&
      (activeGroup.ownerId === profile.ownerId || myMemberDoc?.role === 'owner' || myMemberDoc?.role === 'mod')
  );
  const savedSet = useMemo(() => new Set(savedPosts.map((s) => s.postId)), [savedPosts]);

  const formatCommunityError = (err: unknown, fallback: string, step?: string): string => {
    const code = (err as { code?: string })?.code;
    const message = err instanceof Error ? err.message : '';
    const ctx = step ? ` [${step}]` : '';
    if (err) {
      console.error(`Community error${ctx}:`, {
        code,
        message,
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
      });
    }
    if (code === 'permission-denied') {
      if (auth.currentUser && !auth.currentUser.emailVerified) {
        return 'Please verify your email address before joining a community.';
      }
      return `Permission denied${ctx}. Please refresh the page or sign out and back in.`;
    }
    return message || fallback;
  };

  // Refresh the Firebase ID token once and retry if a stale token caused permission-denied
  const runWithTokenRetry = async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'permission-denied' && auth.currentUser) {
        await auth.currentUser.getIdToken(true).catch(() => {});
        return await fn();
      }
      throw err;
    }
  };

  useEffect(() => {
    setCommError(null);
    setCommNotice(null);
    if (!activeGroup) {
      setPosts([]);
      setChatMsgs([]);
      setMembers([]);
      return;
    }
    const u1 = isMember
      ? subscribeCommunityPosts(activeGroup.id, setPosts, (err) =>
          setCommError((prev) => prev || formatCommunityError(err, 'Could not load posts.', 'posts'))
        )
      : (() => {
          setPosts([]);
          return () => {};
        })();
    const u2 = subscribeCommunityMessages(activeGroup.id, setChatMsgs, (err) =>
      setCommError((prev) => prev || formatCommunityError(err, 'Could not load group chat.', 'messages'))
    );
    const u3 = subscribeCommunityMembers(activeGroup.id, setMembers, (err) =>
      setCommError((prev) => prev || formatCommunityError(err, 'Could not load members.', 'members'))
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [activeGroup?.id, isMember]);

  // Unified, flat directory combining active communities and ready-to-join starter rooms
  const directoryEntries = useMemo<DirectoryEntry[]>(() => {
    const liveEntries: DirectoryEntry[] = communities.map((g) => ({
      kind: 'live',
      id: g.id,
      slug: g.slug,
      name: g.name,
      topic: g.topic || 'Trading',
      description: g.description || 'Share setups, charts, and lessons with traders.',
      visibility: g.visibility,
      accentColor: g.accentColor || '#089981',
      memberCount: g.memberCount || 0,
      isMember: Boolean(g.memberIds?.includes(profile.ownerId)),
      group: g,
    }));

    const liveSlugs = new Set(communities.map((g) => g.slug));
    const starterEntries: DirectoryEntry[] = DEFAULT_COMMUNITIES_CATALOG.filter(
      (c) => !liveSlugs.has(c.slug)
    ).map((c) => ({
      kind: 'starter',
      id: `starter_${c.slug}`,
      slug: c.slug,
      name: c.name,
      topic: c.topic,
      description: c.description,
      visibility: 'public',
      accentColor: c.accentColor || '#089981',
      memberCount: 0,
      isMember: false,
    }));

    const combined = [...liveEntries, ...starterEntries];
    const q = searchQuery.trim().toLowerCase();

    return combined.filter((entry) => {
      if (filter === 'joined' && !entry.isMember) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.topic.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    });
  }, [communities, profile.ownerId, filter, searchQuery]);

  const joinedCount = useMemo(
    () => communities.filter((g) => g.memberIds?.includes(profile.ownerId)).length,
    [communities, profile.ownerId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (name.trim().length < 2) {
      setCommError('Community name must be at least 2 characters.');
      return;
    }
    setCommError(null);
    setCommNotice(null);
    setBusyAction('create');
    try {
      const id = await runWithTokenRetry(() =>
        createCommunityGroup({
          owner: profile,
          name,
          topic: topic || 'Trading',
          description,
          visibility,
          accentColor: '#089981',
        })
      );
      setName('');
      setTopic('');
      setDescription('');
      setShowCreate(false);
      setSelectedId(id);
      setSubTab('chat');
      setCommNotice('Group created and ready.');
    } catch (err) {
      setCommError(formatCommunityError(err, 'Failed to create group.', 'create group'));
    } finally {
      setBusyAction(null);
    }
  };

  // One-tap join & open: handles both live public rooms and unseeded starter rooms seamlessly
  const handleEntryClick = async (entry: DirectoryEntry) => {
    setCommError(null);
    setCommNotice(null);

    if (entry.kind === 'live') {
      if (entry.isMember) {
        setSelectedId(entry.group.id);
        setSubTab('chat');
        return;
      }
      if (entry.visibility === 'private') {
        setCommError('This is a private group. Only the host can add new members.');
        return;
      }
      setBusyAction(`entry:${entry.id}`);
      try {
        await runWithTokenRetry(() => joinCommunity(entry.group, profile));
        setSelectedId(entry.group.id);
        setSubTab('chat');
        setCommNotice(`Joined ${entry.name}.`);
      } catch (err) {
        setCommError(formatCommunityError(err, 'Could not join this group.', 'join group'));
      } finally {
        setBusyAction(null);
      }
      return;
    }

    // Starter room: create/open and ensure user is joined in one smooth tap
    setBusyAction(`entry:${entry.id}`);
    try {
      const id = await runWithTokenRetry(() => ensureTopicCommunity(profile, entry.slug));
      if (id) {
        const existingGroup = communities.find((g) => g.id === id);
        if (existingGroup && !existingGroup.memberIds?.includes(profile.ownerId)) {
          await runWithTokenRetry(() => joinCommunity(existingGroup, profile));
        }
        setSelectedId(id);
        setSubTab('chat');
        setCommNotice(`Welcome to ${entry.name}.`);
      }
    } catch (err) {
      setCommError(formatCommunityError(err, 'Could not open this topic room.', 'open starter room'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoin = async (group: CommunityGroup) => {
    setCommError(null);
    setCommNotice(null);
    setBusyAction('join');
    try {
      await runWithTokenRetry(() => joinCommunity(group, profile));
      setCommNotice(`Joined ${group.name}.`);
    } catch (err) {
      setCommError(formatCommunityError(err, 'Could not join this group.', 'join group'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleLeave = async (group: CommunityGroup) => {
    setCommError(null);
    setCommNotice(null);
    setBusyAction('leave');
    try {
      await runWithTokenRetry(() => leaveCommunity(group, profile.ownerId));
      setCommNotice(`Left ${group.name}.`);
      setSelectedId(null);
    } catch (err) {
      setCommError(formatCommunityError(err, 'Could not leave this group.', 'leave group'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendGroupMessage = async () => {
    if (!activeGroup || !chatDraft.trim() || busyAction === 'send') return;
    setCommError(null);
    setBusyAction('send');
    try {
      await runWithTokenRetry(() => sendCommunityMessage(activeGroup.id, profile, chatDraft));
      setChatDraft('');
    } catch (err) {
      setCommError(formatCommunityError(err, 'Could not send message.', 'send message'));
    } finally {
      setBusyAction(null);
    }
  };

  const renderFeedback = () => (
    <>
      {commError && (
        <div className="px-4 py-2.5 rounded-xl border mp-red-border mp-red-bg text-xs flex items-center justify-between gap-2 shrink-0">
          <span className="inline-flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="break-words">{commError}</span>
          </span>
          <button
            type="button"
            onClick={() => setCommError(null)}
            className="p-0.5 opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {commNotice && !commError && (
        <div className="px-4 py-2.5 rounded-xl border mp-green-border mp-green-bg text-xs flex items-center justify-between gap-2 shrink-0">
          <span>{commNotice}</span>
          <button
            type="button"
            onClick={() => setCommNotice(null)}
            className="p-0.5 opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );

  // ─── VIEW 1: Clean, simple opened room view ────────────────────────────────
  if (activeGroup) {
    const GroupIcon = pickTopicIcon(activeGroup.topic || '');
    return (
      <div className="h-full flex flex-col min-w-0 min-h-0 overflow-hidden mp-doodle-bg">
        {/* Room top header */}
        <header className="px-4 sm:px-6 py-3.5 border-b mp-border-subtle mp-surface shrink-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg mp-surface-2 text-xs font-medium mp-muted hover:mp-text cursor-pointer shrink-0 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All groups</span>
              </button>

              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: `${activeGroup.accentColor || '#089981'}18`,
                  color: activeGroup.accentColor || '#089981',
                }}
              >
                <GroupIcon className="w-4 h-4" />
              </div>

              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold mp-text truncate">
                  {activeGroup.name}
                </h2>
                <div className="text-xs mp-muted flex items-center gap-1.5 flex-wrap tabular-nums">
                  <span>{activeGroup.topic}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeGroup.memberCount || 0} member{activeGroup.memberCount === 1 ? '' : 's'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">Host @{activeGroup.ownerUsername}</span>
                </div>
              </div>
            </div>

            {isMember ? (
              activeGroup.ownerId !== profile.ownerId && (
                <button
                  type="button"
                  disabled={busyAction === 'leave'}
                  onClick={() => handleLeave(activeGroup)}
                  className="px-3.5 py-1.5 rounded-lg border mp-border text-xs font-medium mp-muted hover:mp-red cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  {busyAction === 'leave' && <Loader2 className="w-3 h-3 animate-spin" />}
                  {busyAction === 'leave' ? 'Leaving…' : 'Leave group'}
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={busyAction === 'join'}
                onClick={() => handleJoin(activeGroup)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap hover:opacity-95"
                style={{ backgroundColor: 'var(--mp-green)' }}
              >
                {busyAction === 'join' && <Loader2 className="w-3 h-3 animate-spin" />}
                {busyAction === 'join' ? 'Joining…' : 'Join group'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl mp-surface-2 w-fit max-w-full overflow-x-auto">
            {(
              [
                ['chat', 'Chat'],
                ['posts', `Posts (${posts.length})`],
                ['resources', `Resources (${activeGroup.pinnedResources?.length || 0})`],
                ['members', `Members (${members.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                  subTab === id
                    ? 'mp-surface mp-text font-semibold mp-shadow-sm'
                    : 'mp-muted hover:mp-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {(commError || commNotice) && (
          <div className="px-4 sm:px-6 pt-3 shrink-0">{renderFeedback()}</div>
        )}

        {subTab === 'chat' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto mp-wa-canvas px-4 sm:px-6 lg:px-12 py-4">
              {chatMsgs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-2 py-12">
                  <div className="w-11 h-11 rounded-2xl mp-surface border mp-border flex items-center justify-center mp-muted">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium mp-text">Welcome to {activeGroup.name}</p>
                  <p className="text-xs mp-muted max-w-sm leading-relaxed">
                    {activeGroup.description || 'Say hello and share your market outlook below.'}
                  </p>
                </div>
              ) : (
                chatMsgs.map((m, idx) => {
                  const mine = m.authorId === profile.ownerId;
                  const msgMs = getGroupMsgMillis(m.createdAt) || Date.now();
                  const prevMsg = idx > 0 ? chatMsgs[idx - 1] : null;
                  const prevMs = prevMsg ? getGroupMsgMillis(prevMsg.createdAt) || Date.now() : 0;
                  const showDateDivider = !prevMsg || getGroupDayKey(msgMs) !== getGroupDayKey(prevMs);
                  const isFirstInGroup = showDateDivider || prevMsg?.authorId !== m.authorId;

                  return (
                    <div key={m.id}>
                      {showDateDivider && (
                        <div className="flex justify-center my-3">
                          <span className="px-3 py-1 rounded-lg mp-wa-date-chip text-[11px] font-medium mp-muted tabular-nums">
                            {formatGroupDateDivider(msgMs)}
                          </span>
                        </div>
                      )}
                      <div
                        className={`flex mp-msg-enter ${mine ? 'justify-end' : 'justify-start'} ${
                          idx === 0 || showDateDivider ? '' : isFirstInGroup ? 'mt-2.5' : 'mt-1'
                        }`}
                      >
                        <div
                          className={`relative max-w-[85%] sm:max-w-[68%] px-3 py-1.5 rounded-xl space-y-0.5 ${
                            mine
                              ? `mp-wa-bubble-out ${isFirstInGroup ? 'rounded-tr-none mp-wa-tail-out' : ''}`
                              : `mp-wa-bubble-in ${isFirstInGroup ? 'rounded-tl-none mp-wa-tail-in' : ''}`
                          }`}
                        >
                          {!mine && isFirstInGroup && (
                            <div className="text-[11px] font-semibold mp-green">
                              {m.authorDisplayName}{' '}
                              <span className="font-normal font-mono opacity-75">@{m.authorUsername}</span>
                            </div>
                          )}
                          <div className="flex items-end gap-2">
                            <p className="text-[13.5px] leading-[1.45] whitespace-pre-wrap break-words">
                              {m.text}
                            </p>
                            <span className="ml-auto shrink-0 text-[10.5px] mp-wa-meta font-mono tabular-nums translate-y-0.5">
                              {formatRelativeTime(m.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {isMember ? (
              <div className="px-3 sm:px-5 py-2.5 border-t mp-border-subtle mp-wa-header flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && chatDraft.trim()) {
                      e.preventDefault();
                      void handleSendGroupMessage();
                    }
                  }}
                  placeholder={`Message ${activeGroup.name}`}
                  className="flex-1 px-4 py-2.5 rounded-full mp-surface text-[13.5px] mp-text placeholder:mp-faint focus:outline-none border mp-border-subtle"
                />
                <button
                  type="button"
                  disabled={busyAction === 'send' || !chatDraft.trim()}
                  onClick={() => void handleSendGroupMessage()}
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                  aria-label="Send group message"
                >
                  {busyAction === 'send' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            ) : (
              <div className="px-4 py-3 border-t mp-border-subtle mp-surface flex flex-wrap items-center justify-center gap-3 text-xs mp-muted shrink-0">
                <span>Join {activeGroup.name} to reply and share setups.</span>
                <button
                  type="button"
                  disabled={busyAction === 'join'}
                  onClick={() => handleJoin(activeGroup)}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--mp-green)' }}
                >
                  {busyAction === 'join' ? 'Joining…' : 'Join group'}
                </button>
              </div>
            )}
          </div>
        )}

        {subTab === 'posts' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 mp-doodle-bg">
            <div className="max-w-3xl mx-auto space-y-4">
              {isMember && (
                <PostComposer
                  profile={profile}
                  communityId={activeGroup.id}
                  communityName={activeGroup.name}
                />
              )}
              {posts.length === 0 ? (
                <div className="mp-surface border mp-border rounded-2xl p-8 text-center text-xs mp-muted">
                  No posts in {activeGroup.name} yet. Share the first chart or lesson.
                </div>
              ) : (
                posts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    profile={profile}
                    isSaved={savedSet.has(p.id)}
                    canModerate={isMod}
                    onSelectAuthor={onSelectAuthor}
                    onOpenLightbox={(url, item: CommunityMediaItem) =>
                      setLightbox({ url, meta: communityMediaToAttachmentMeta(item), label: item.name })
                    }
                  />
                ))
              )}
            </div>
          </div>
        )}

        {subTab === 'resources' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 mp-doodle-bg">
            <div className="max-w-3xl mx-auto space-y-4">
              {activeGroup.rulesText && (
                <div className="mp-surface border mp-border rounded-2xl p-5 text-sm space-y-1.5">
                  <div className="font-semibold mp-text">Group guidelines</div>
                  <p className="text-xs sm:text-[13px] mp-muted leading-relaxed">{activeGroup.rulesText}</p>
                </div>
              )}

              {isMod && (
                <div className="mp-surface border mp-border rounded-2xl p-5 space-y-3">
                  <div className="text-xs font-semibold mp-text inline-flex items-center gap-1.5">
                    <Pin className="w-3.5 h-3.5 mp-green" /> Pin a helpful resource
                  </div>
                  <input
                    type="text"
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="Resource title"
                    className="w-full px-3.5 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                  />
                  <input
                    type="text"
                    value={resNote}
                    onChange={(e) => setResNote(e.target.value)}
                    placeholder="Why this helps members"
                    className="w-full px-3.5 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                  />
                  <input
                    type="url"
                    value={resUrl}
                    onChange={(e) => setResUrl(e.target.value)}
                    placeholder="Optional https:// link"
                    className="w-full px-3.5 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busyAction === 'pin' || !resTitle.trim()}
                    onClick={async () => {
                      if (!resTitle.trim()) return;
                      setCommError(null);
                      setBusyAction('pin');
                      try {
                        await addPinnedCommunityResource(activeGroup, {
                          id: makeId('res'),
                          title: resTitle.trim(),
                          note: resNote.trim(),
                          url: resUrl.trim() || undefined,
                          pinnedBy: profile.username,
                          pinnedAt: new Date().toISOString(),
                        });
                        setResTitle('');
                        setResNote('');
                        setResUrl('');
                      } catch (err) {
                        setCommError(formatCommunityError(err, 'Could not pin resource.'));
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: 'var(--mp-green)' }}
                  >
                    {busyAction === 'pin' ? 'Pinning…' : 'Pin resource'}
                  </button>
                </div>
              )}

              {(activeGroup.pinnedResources || []).length === 0 ? (
                <p className="text-xs mp-faint py-4">No pinned resources yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {activeGroup.pinnedResources.map((r) => (
                    <div key={r.id} className="mp-surface border mp-border rounded-2xl p-4 space-y-1 text-xs">
                      <div className="text-sm font-semibold mp-text">{r.title}</div>
                      {r.note && <p className="mp-muted leading-relaxed">{r.note}</p>}
                      {r.url && <div className="text-xs mp-green truncate">{r.url}</div>}
                      <div className="text-[11px] mp-faint pt-0.5">Pinned by @{r.pinnedBy}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {subTab === 'members' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 mp-doodle-bg">
            <div className="max-w-3xl mx-auto mp-surface border mp-border rounded-2xl divide-y mp-border-subtle">
              {members.map((m) => (
                <div
                  key={m.uid}
                  className="px-4 py-3 flex items-center justify-between text-xs sm:text-[13px]"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold mp-text">{m.displayName}</span>
                    <span className="mp-muted font-mono ml-2">@{m.username}</span>
                  </div>
                  <span className="text-xs mp-faint capitalize shrink-0">{m.role}</span>
                </div>
              ))}
              {members.length === 0 && (
                <div className="p-6 text-xs mp-muted flex items-center justify-center gap-2">
                  <Users className="w-4 h-4" /> Be the first member to join.
                </div>
              )}
            </div>
          </div>
        )}

        {lightbox && (
          <ScreenshotLightbox items={[lightbox]} initialIndex={0} onClose={() => setLightbox(null)} />
        )}
      </div>
    );
  }

  // ─── VIEW 2: Clean, one-tap community discovery gallery ────────────────────
  return (
    <div className="h-full overflow-y-auto mp-doodle-bg">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Clean simple header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mp-text">
              Communities
            </h1>
            <p className="text-sm mp-muted">
              Pick a topic room to join and chat with traders in one tap.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCommError(null);
              setShowCreate(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold text-white cursor-pointer shrink-0 whitespace-nowrap hover:opacity-95"
            style={{ backgroundColor: 'var(--mp-green)' }}
          >
            <Plus className="w-4 h-4" />
            <span>New group</span>
          </button>
        </header>

        {/* Feedback */}
        {(commError || commNotice) && renderFeedback()}

        {/* Simple search + 2-tab filter bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 mp-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search groups or topics…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border mp-border mp-surface text-sm mp-text placeholder:mp-faint focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl mp-surface-2 w-fit shrink-0">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors whitespace-nowrap ${
                filter === 'all'
                  ? 'mp-surface mp-text font-semibold mp-shadow-sm'
                  : 'mp-muted hover:mp-text'
              }`}
            >
              All groups
            </button>
            <button
              type="button"
              onClick={() => setFilter('joined')}
              className={`px-3.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
                filter === 'joined'
                  ? 'mp-surface mp-text font-semibold mp-shadow-sm'
                  : 'mp-muted hover:mp-text'
              }`}
            >
              Joined ({joinedCount})
            </button>
          </div>
        </div>

        {/* Clean card grid — one clear action per card */}
        {directoryEntries.length === 0 ? (
          <div className="mp-surface border mp-border rounded-2xl p-10 text-center space-y-3">
            <Hash className="w-8 h-8 mp-faint mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold mp-text">
                {filter === 'joined' ? "You haven't joined any groups yet" : 'No matching groups found'}
              </p>
              <p className="text-xs mp-muted">
                {filter === 'joined'
                  ? 'Switch to All groups and tap Join on any topic that interests you.'
                  : 'Try another search word, or create your own group.'}
              </p>
            </div>
            {filter === 'joined' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="px-4 py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
              >
                Browse all groups
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {directoryEntries.map((entry) => {
              const Icon = pickTopicIcon(entry.topic);
              const isBusy = busyAction === `entry:${entry.id}`;
              const isPrivateLocked = entry.visibility === 'private' && !entry.isMember;

              return (
                <article
                  key={entry.id}
                  className="mp-surface border mp-border rounded-2xl p-5 flex flex-col justify-between gap-4 hover:mp-green-border transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${entry.accentColor}16`,
                          color: entry.accentColor,
                        }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] mp-faint pt-0.5 shrink-0">
                        {entry.visibility === 'private' ? (
                          <>
                            <Lock className="w-3 h-3" />
                            <span>Private</span>
                          </>
                        ) : (
                          <>
                            <Globe className="w-3 h-3" />
                            <span>Public</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h2 className="text-[15px] font-semibold mp-text leading-snug">
                        {entry.name}
                      </h2>
                      <div className="text-xs mp-faint flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span>{entry.topic}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.kind === 'starter'
                            ? 'Ready to join'
                            : `${entry.memberCount} member${entry.memberCount === 1 ? '' : 's'}`}
                        </span>
                      </div>
                    </div>

                    <p className="text-[13px] mp-muted leading-relaxed line-clamp-2">
                      {entry.description}
                    </p>
                  </div>

                  <div className="pt-1">
                    {isPrivateLocked ? (
                      <div className="w-full py-2.5 px-4 rounded-xl mp-surface-2 text-center text-xs font-medium mp-muted">
                        Invite only
                      </div>
                    ) : entry.isMember ? (
                      <button
                        type="button"
                        onClick={() => void handleEntryClick(entry)}
                        className="w-full py-2.5 px-4 rounded-xl border mp-border mp-surface-2 hover:mp-green-border text-xs font-semibold mp-text cursor-pointer"
                      >
                        Open room
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleEntryClick(entry)}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5 hover:opacity-95"
                        style={{ backgroundColor: 'var(--mp-green)' }}
                      >
                        {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{isBusy ? 'Opening…' : 'Join & open'}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Group Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[3px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-comm-title"
          onClick={() => {
            if (busyAction !== 'create') setShowCreate(false);
          }}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md mp-surface border mp-border rounded-2xl mp-shadow p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h2 id="create-comm-title" className="text-base font-semibold mp-text">
                  Create a new group
                </h2>
                <p className="text-xs mp-muted">
                  Start a focused room for a pair, strategy, or trading habit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {commError && (
              <div className="px-3 py-2 rounded-xl border mp-red-border mp-red-bg text-xs">
                {commError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium mp-text">Group name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="London Session Price Action"
                className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface-2 text-sm mp-text focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium mp-text">Topic</label>
                <input
                  type="text"
                  maxLength={60}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Price Action"
                  className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface-2 text-sm mp-text focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium mp-text">Who can join</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                  className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface-2 text-sm mp-text focus:outline-none"
                >
                  <option value="public">Anyone (Public)</option>
                  <option value="private">Invite only (Private)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium mp-text">Short description</label>
              <textarea
                rows={3}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will traders discuss and learn here?"
                className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface-2 text-sm mp-text resize-none focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busyAction === 'create'}
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl mp-surface-2 text-xs font-medium mp-muted hover:mp-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'create'}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5 hover:opacity-95"
                style={{ backgroundColor: 'var(--mp-green)' }}
              >
                {busyAction === 'create' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{busyAction === 'create' ? 'Creating…' : 'Create & open'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
