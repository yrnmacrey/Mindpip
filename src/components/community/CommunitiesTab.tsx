import { useEffect, useState } from 'react';
import {
  Globe,
  Hash,
  Lock,
  Pin,
  Plus,
  Send,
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
import { makeId } from '../../lib/firebase';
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
  const [subTab, setSubTab] = useState<'posts' | 'chat' | 'resources' | 'members'>('posts');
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

  const activeGroup = communities.find((g) => g.id === selectedId) || null;
  const isMember = Boolean(activeGroup?.memberIds?.includes(profile.ownerId));
  const myMemberDoc = members.find((m) => m.uid === profile.ownerId);
  const isMod = Boolean(
    activeGroup &&
      (activeGroup.ownerId === profile.ownerId || myMemberDoc?.role === 'owner' || myMemberDoc?.role === 'mod')
  );
  const savedSet = new Set(savedPosts.map((s) => s.postId));

  useEffect(() => {
    if (!activeGroup) {
      setPosts([]);
      setChatMsgs([]);
      setMembers([]);
      return;
    }
    const u1 = subscribeCommunityPosts(activeGroup.id, setPosts);
    const u2 = subscribeCommunityMessages(activeGroup.id, setChatMsgs);
    const u3 = subscribeCommunityMembers(activeGroup.id, setMembers);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [activeGroup?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = await createCommunityGroup({
      owner: profile,
      name,
      topic: topic || 'Trading',
      description,
      visibility,
      accentColor: '#089981',
    });
    setName('');
    setTopic('');
    setDescription('');
    setShowCreate(false);
    setSelectedId(id);
  };

  const openTopic = async (slug: string) => {
    const id = await ensureTopicCommunity(profile, slug);
    if (id) setSelectedId(id);
  };

  const unseededCatalog = DEFAULT_COMMUNITIES_CATALOG.filter(
    (c) => !communities.some((g) => g.slug === c.slug)
  );

  return (
    <div className="h-full flex flex-col md:flex-row min-h-0">
      {/* Directory sidebar */}
      <aside
        className={`${
          activeGroup ? 'hidden md:flex' : 'flex'
        } md:w-72 border-r mp-border-subtle mp-surface flex-col shrink-0 min-h-0`}
      >
        <div className="p-3 border-b mp-border-subtle flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider mp-muted">Communities</h2>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg mp-green-bg mp-green-border border text-[11px] font-semibold cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Create
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {communities.map((g) => {
            const active = g.id === selectedId;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedId(g.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                  active ? 'mp-green-bg mp-green-border' : 'border-transparent hover:mp-surface-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: g.accentColor || '#089981' }}
                    />
                    <span className="text-xs font-semibold mp-text truncate">{g.name}</span>
                  </div>
                  {g.visibility === 'private' ? (
                    <Lock className="w-3 h-3 mp-faint shrink-0" />
                  ) : (
                    <Globe className="w-3 h-3 mp-faint shrink-0" />
                  )}
                </div>
                <div className="text-[10px] mp-muted">
                  {g.topic} · {g.memberCount || 0} member{g.memberCount === 1 ? '' : 's'}
                </div>
              </button>
            );
          })}

          {unseededCatalog.length > 0 && (
            <div className="pt-2 border-t mp-border-subtle space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider mp-faint px-1">
                Starter Topic Rooms
              </div>
              {unseededCatalog.map((topicItem) => (
                <button
                  key={topicItem.slug}
                  type="button"
                  onClick={() => openTopic(topicItem.slug)}
                  className="w-full text-left px-2.5 py-2 rounded-xl border mp-border mp-surface-2 hover:mp-green-border cursor-pointer space-y-0.5"
                >
                  <div className="text-xs font-medium mp-text">{topicItem.name}</div>
                  <div className="text-[10px] mp-faint">{topicItem.topic} · Click to open</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {showCreate ? (
          <form onSubmit={handleCreate} className="max-w-lg mx-auto w-full p-4 md:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Create a Community</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1 mp-muted cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium mp-text">Community name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="London Session Price Action"
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium mp-text">Topic</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Price Action"
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium mp-text">Visibility</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium mp-text">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will members discuss and learn here?"
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text resize-none focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
            >
              Create community
            </button>
          </form>
        ) : !activeGroup ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
            <Hash className="w-8 h-8 mp-faint" />
            <p className="text-sm font-medium mp-text">Explore interest-based trading communities</p>
            <p className="text-xs mp-muted max-w-sm">
              Select a community from the sidebar or open a starter room like Gold Traders, Price Action, or Trading Psychology.
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-3 border-b mp-border-subtle mp-surface space-y-2.5 shrink-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="md:hidden px-2 py-1 rounded-lg border mp-border text-xs mp-muted cursor-pointer"
                  >
                    Back
                  </button>
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: activeGroup.accentColor || '#089981' }}
                      />
                      <h3 className="text-sm font-semibold mp-text">{activeGroup.name}</h3>
                    </div>
                    <p className="text-xs mp-muted mt-0.5 max-w-2xl">{activeGroup.description}</p>
                    <div className="text-[11px] mp-faint mt-0.5">
                      {activeGroup.topic} · {activeGroup.memberCount || 0} member{activeGroup.memberCount === 1 ? '' : 's'} · Host @{activeGroup.ownerUsername}
                    </div>
                  </div>
                </div>
                {isMember ? (
                  activeGroup.ownerId !== profile.ownerId && (
                    <button
                      type="button"
                      onClick={() => leaveCommunity(activeGroup, profile.ownerId)}
                      className="px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted hover:mp-red cursor-pointer"
                    >
                      Leave
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => joinCommunity(activeGroup, profile)}
                    className="px-4 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                  >
                    Join community
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['posts', `Posts (${posts.length})`],
                    ['chat', 'Group Chat'],
                    ['resources', `Pinned Resources (${activeGroup.pinnedResources?.length || 0})`],
                    ['members', `Members (${members.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSubTab(id)}
                    className={`px-3 py-1 rounded-lg border text-xs whitespace-nowrap cursor-pointer ${
                      subTab === id ? 'mp-green-bg mp-green-border font-semibold' : 'mp-border mp-surface-2 mp-muted'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {subTab === 'posts' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {isMember && (
                  <PostComposer
                    profile={profile}
                    communityId={activeGroup.id}
                    communityName={activeGroup.name}
                  />
                )}
                {posts.length === 0 ? (
                  <div className="mp-surface border mp-border rounded-2xl p-6 text-center text-xs mp-muted">
                    No posts in {activeGroup.name} yet.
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
            )}

            {subTab === 'chat' && (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto mp-wa-canvas px-4 sm:px-6 lg:px-12 py-4">
                  {chatMsgs.length === 0 ? (
                    <div className="text-center py-8">
                      <span className="inline-block px-3.5 py-1.5 rounded-lg mp-wa-date-chip text-xs mp-muted">
                        Start the group conversation below.
                      </span>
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
                                <p className="text-[13.5px] leading-[1.42] whitespace-pre-wrap break-words">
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
                  <div className="px-3 py-2.5 border-t mp-border-subtle mp-wa-header flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && chatDraft.trim()) {
                          e.preventDefault();
                          sendCommunityMessage(activeGroup.id, profile, chatDraft).then(() => setChatDraft(''));
                        }
                      }}
                      placeholder={`Message ${activeGroup.name}`}
                      className="flex-1 px-4 py-2.5 rounded-full mp-surface text-[13.5px] mp-text placeholder:mp-faint focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        chatDraft.trim() &&
                        sendCommunityMessage(activeGroup.id, profile, chatDraft).then(() => setChatDraft(''))
                      }
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                      style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                      aria-label="Send group message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="p-3 border-t mp-border-subtle mp-wa-header text-center text-xs mp-muted shrink-0">
                    Join this community to post in group chat.
                  </div>
                )}
              </div>
            )}

            {subTab === 'resources' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {activeGroup.rulesText && (
                  <div className="mp-surface border mp-border rounded-xl p-3.5 text-xs space-y-1">
                    <div className="font-semibold mp-text">Community Guidelines</div>
                    <p className="mp-muted leading-relaxed">{activeGroup.rulesText}</p>
                  </div>
                )}

                {isMod && (
                  <div className="mp-surface border mp-border rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold mp-text inline-flex items-center gap-1.5">
                      <Pin className="w-3.5 h-3.5 mp-green" /> Pin a resource (Moderator)
                    </div>
                    <input
                      type="text"
                      value={resTitle}
                      onChange={(e) => setResTitle(e.target.value)}
                      placeholder="Resource title"
                      className="w-full px-3 py-1.5 rounded-lg border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                    />
                    <input
                      type="text"
                      value={resNote}
                      onChange={(e) => setResNote(e.target.value)}
                      placeholder="Why this helps members…"
                      className="w-full px-3 py-1.5 rounded-lg border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                    />
                    <input
                      type="url"
                      value={resUrl}
                      onChange={(e) => setResUrl(e.target.value)}
                      placeholder="Optional https:// link"
                      className="w-full px-3 py-1.5 rounded-lg border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!resTitle.trim()) return;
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
                      }}
                      className="px-3.5 py-1.5 rounded-lg mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                    >
                      Pin resource
                    </button>
                  </div>
                )}

                {(activeGroup.pinnedResources || []).length === 0 ? (
                  <p className="text-xs mp-faint">No pinned resources yet.</p>
                ) : (
                  <div className="space-y-2">
                    {activeGroup.pinnedResources.map((r) => (
                      <div key={r.id} className="mp-surface border mp-border rounded-xl p-3 space-y-1 text-xs">
                        <div className="font-semibold mp-text">{r.title}</div>
                        {r.note && <p className="mp-muted">{r.note}</p>}
                        {r.url && <div className="text-[11px] mp-green truncate">{r.url}</div>}
                        <div className="text-[10px] mp-faint">Pinned by @{r.pinnedBy}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {subTab === 'members' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {members.map((m) => (
                  <div
                    key={m.uid}
                    className="mp-surface border mp-border rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold mp-text">{m.displayName}</span>{' '}
                      <span className="mp-muted">@{m.username}</span>
                    </div>
                    <span className="text-[11px] font-mono mp-muted capitalize">
                      {m.role}
                    </span>
                  </div>
                ))}
                {members.length === 0 && (
                  <div className="text-xs mp-muted flex items-center gap-2">
                    <Users className="w-4 h-4" /> Be the first member to join.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {lightbox && (
        <ScreenshotLightbox items={[lightbox]} initialIndex={0} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}
