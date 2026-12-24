import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Camera,
  Check,
  Copy,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Send,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';
import {
  communityMediaToAttachmentMeta,
  type CommunityMediaItem,
  type CommunityPost,
  type CommunityProfile,
  type PostComment,
  type SavedPostItem,
} from '../../types/community';
import {
  addPostComment,
  blockUser,
  followTrader,
  formatRelativeTime,
  hasUserLikedPost,
  listPostsByAuthor,
  savePostToCollection,
  subscribePostComments,
  togglePostLike,
  unfollowTrader,
  unsavePost,
} from '../../lib/communityService';
import { getSharedMediaUrl } from '../../lib/sharedMediaVault';
import { ScreenshotLightbox, type LightboxItem } from '../ScreenshotLightbox';
import { ReportModal, TraderAvatar } from './CommunityShared';

function GridTileImage({ item }: { item: CommunityMediaItem }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    getSharedMediaUrl(item.mediaKey).then((resolved) => {
      if (active && resolved) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [item.mediaKey]);

  if (!url) {
    return (
      <div className="w-full h-full mp-surface-2 flex items-center justify-center mp-faint">
        <ImageIcon className="w-6 h-6 opacity-50" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={item.caption || item.name}
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover"
    />
  );
}

function ProfilePostDetailModal({
  post,
  myProfile,
  isSaved,
  onClose,
  onOpenLightbox,
  onSavedToggle,
}: {
  post: CommunityPost;
  myProfile: CommunityProfile;
  isSaved: boolean;
  onClose: () => void;
  onOpenLightbox: (url: string, item: CommunityMediaItem) => void;
  onSavedToggle: (postId: string, nextSaved: boolean) => void;
}) {
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imgUrl, setImgUrl] = useState<string | null>(null);

  const firstImage = post.media?.find((m) => m.kind === 'image');

  useEffect(() => {
    hasUserLikedPost(post.id, myProfile.ownerId)
      .then(setLiked)
      .catch(() => {});
    return subscribePostComments(post.id, setComments);
  }, [post.id, myProfile.ownerId]);

  useEffect(() => {
    if (!firstImage) {
      setImgUrl(null);
      return;
    }
    let active = true;
    getSharedMediaUrl(firstImage.mediaKey).then((u) => {
      if (active) setImgUrl(u);
    });
    return () => {
      active = false;
    };
  }, [firstImage?.mediaKey]);

  const handleLike = async () => {
    const next = await togglePostLike(post, myProfile, liked);
    setLiked(next);
    setLikesCount((c) => Math.max(0, c + (next ? 1 : -1)));
  };

  const handleSave = async () => {
    if (isSaved) {
      await unsavePost(myProfile.ownerId, post.id);
      onSavedToggle(post.id, false);
    } else {
      await savePostToCollection(myProfile.ownerId, post.id);
      onSavedToggle(post.id, true);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submitting) return;
    setSubmitting(true);
    try {
      await addPostComment(post, myProfile, commentText);
      setCommentText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow grid grid-cols-1 md:grid-cols-[1.2fr_1fr]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left visual stage (Instagram style) */}
        <div className="bg-black/90 flex items-center justify-center min-h-[220px] md:min-h-[460px] p-4 relative overflow-hidden">
          {firstImage && imgUrl ? (
            <img
              src={imgUrl}
              alt={post.title || 'Post chart'}
              referrerPolicy="no-referrer"
              onClick={() => onOpenLightbox(imgUrl, firstImage)}
              className="max-h-[70vh] w-full object-contain cursor-zoom-in rounded-lg"
            />
          ) : (
            <div className="w-full h-full flex flex-col justify-center p-6 sm:p-8 text-left text-white space-y-3 bg-gradient-to-br from-slate-900 via-emerald-950/70 to-slate-950 rounded-xl">
              <div className="text-xs text-emerald-300 font-medium capitalize">
                {post.category}
                {post.chartMeta?.instrument ? ` · ${post.chartMeta.instrument}` : ''}
                {post.chartMeta?.bias ? ` · ${post.chartMeta.bias}` : ''}
              </div>
              {post.title && (
                <h3 className="text-xl sm:text-2xl font-semibold leading-snug text-white">
                  {post.title}
                </h3>
              )}
              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                {post.body}
              </p>
            </div>
          )}
        </div>

        {/* Right caption + comments column */}
        <div className="flex flex-col min-h-0 max-h-[52vh] md:max-h-[88vh]">
          <div className="px-4 py-3 border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <TraderAvatar
                displayName={post.authorDisplayName}
                avatarUrl={post.authorAvatar}
                preset={post.authorAvatarPreset}
                size="sm"
                ring
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold mp-text truncate">@{post.authorUsername}</div>
                <div className="text-[11px] mp-faint capitalize">
                  {post.category} · {formatRelativeTime(post.createdAt)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
              aria-label="Close post"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
            {/* Caption */}
            <div className="space-y-1.5 text-xs leading-relaxed">
              <p className="mp-text">
                <span className="font-semibold mr-1.5">@{post.authorUsername}</span>
                {post.title && <span className="font-semibold">{post.title} — </span>}
                <span className="whitespace-pre-wrap">{post.body}</span>
              </p>
              {post.tags?.length > 0 && (
                <p className="text-[11.5px] mp-green">{post.tags.map((t) => `#${t}`).join(' ')}</p>
              )}
            </div>

            {/* Comments */}
            <div className="border-t mp-border-subtle pt-3 space-y-3">
              {comments.length === 0 ? (
                <p className="text-xs mp-faint">No comments yet. Start the discussion.</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2 text-xs">
                    <TraderAvatar
                      displayName={c.authorDisplayName}
                      preset={c.authorAvatarPreset}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="mp-text leading-snug">
                        <span className="font-semibold mr-1.5">@{c.authorUsername}</span>
                        <span>{c.body}</span>
                      </p>
                      <span className="text-[10.5px] mp-faint">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Action bar */}
          <div className="px-4 py-2.5 border-t mp-border-subtle space-y-2.5 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => void handleLike()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold mp-text hover:opacity-80 cursor-pointer tabular-nums"
                  aria-label={liked ? 'Unlike post' : 'Like post'}
                >
                  <Heart
                    className={`w-5 h-5 ${liked ? 'fill-rose-500 text-rose-500' : 'mp-text'}`}
                  />
                  <span>{likesCount}</span>
                </button>
                <span className="inline-flex items-center gap-1.5 text-xs mp-muted tabular-nums">
                  <MessageCircle className="w-5 h-5" />
                  <span>{comments.length}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleSave()}
                className="p-1 mp-text hover:opacity-80 cursor-pointer"
                aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
              >
                <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current mp-green' : ''}`} />
              </button>
            </div>

            <form onSubmit={handleComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment…"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl mp-surface-2 text-xs mp-text placeholder:mp-faint focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submitting}
                className="px-3 py-2 rounded-xl text-xs font-semibold mp-green cursor-pointer disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export function InstagramProfileView({
  trader,
  myProfile,
  isSelf,
  isFollowing = false,
  isFriend = false,
  hasOutgoingReq = false,
  savedPosts = [],
  allPublicPosts = [],
  onEditProfile,
  onCreatePost,
  onMessage,
  onAddFriend,
  onClose,
}: {
  trader: CommunityProfile;
  myProfile: CommunityProfile;
  isSelf: boolean;
  isFollowing?: boolean;
  isFriend?: boolean;
  hasOutgoingReq?: boolean;
  savedPosts?: SavedPostItem[];
  allPublicPosts?: CommunityPost[];
  onEditProfile?: () => void;
  onCreatePost?: () => void;
  onMessage?: (uid: string, username: string, displayName: string) => void;
  onAddFriend?: (trader: CommunityProfile) => void;
  onClose?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'posts' | 'charts' | 'saved'>('posts');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [followingNow, setFollowingNow] = useState(isFollowing);
  const [followersDelta, setFollowersDelta] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [selectedInstrument, setSelectedInstrument] = useState<string | null>(null);
  const [activePost, setActivePost] = useState<CommunityPost | null>(null);
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null);
  const [localSavedSet, setLocalSavedSet] = useState<Set<string>>(
    () => new Set(savedPosts.map((s) => s.postId))
  );

  useEffect(() => {
    setLocalSavedSet(new Set(savedPosts.map((s) => s.postId)));
  }, [savedPosts]);

  useEffect(() => {
    setFollowingNow(isFollowing);
    setFollowersDelta(0);
  }, [isFollowing, trader.ownerId]);

  useEffect(() => {
    let active = true;
    setLoadingPosts(true);
    listPostsByAuthor(trader.ownerId)
      .then((list) => {
        if (!active) return;
        const visible = list.filter(
          (p) => isSelf || p.visibility === 'public' || isFriend
        );
        setPosts(visible);
      })
      .catch(() => {
        if (active) setPosts([]);
      })
      .finally(() => {
        if (active) setLoadingPosts(false);
      });
    return () => {
      active = false;
    };
  }, [trader.ownerId, isSelf, isFriend]);

  const savedPostDocs = useMemo(() => {
    const byId = new Map<string, CommunityPost>();
    for (const p of [...allPublicPosts, ...posts]) byId.set(p.id, p);
    return Array.from(localSavedSet)
      .map((id) => byId.get(id))
      .filter((p): p is CommunityPost => Boolean(p));
  }, [allPublicPosts, posts, localSavedSet]);

  const displayedPosts = useMemo(() => {
    let list =
      activeTab === 'saved'
        ? savedPostDocs
        : activeTab === 'charts'
        ? posts.filter(
            (p) =>
              p.category === 'chart' ||
              p.category === 'analysis' ||
              (p.media && p.media.some((m) => m.kind === 'image'))
          )
        : posts;

    if (selectedInstrument) {
      const needle = selectedInstrument.toLowerCase().replace('/', '');
      list = list.filter(
        (p) =>
          p.chartMeta?.instrument?.toLowerCase().replace('/', '') === needle ||
          p.tags?.some((t) => t.toLowerCase().replace('/', '') === needle) ||
          p.body.toLowerCase().includes(selectedInstrument.toLowerCase())
      );
    }
    return list;
  }, [activeTab, posts, savedPostDocs, selectedInstrument]);

  const handleCopyHandle = async () => {
    try {
      await navigator.clipboard.writeText(`@${trader.username}`);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleToggleFollow = async () => {
    if (followingNow) {
      await unfollowTrader(myProfile.ownerId, trader.ownerId);
      setFollowingNow(false);
      setFollowersDelta((d) => d - 1);
    } else {
      await followTrader(myProfile, trader);
      setFollowingNow(true);
      setFollowersDelta((d) => d + 1);
    }
  };

  const followersDisplay = Math.max(0, (trader.followersCount || 0) + followersDelta);
  const postsDisplay = Math.max(trader.postsCount || 0, posts.length);

  // Story-style highlights derived from real profile data
  const highlights = useMemo(() => {
    const items: Array<{ id: string; label: string; short: string; filterInst?: string }> = [];
    for (const inst of (trader.favoriteInstruments || []).slice(0, 6)) {
      const short = inst.replace('/USD', '').replace('/', '').slice(0, 5);
      items.push({ id: `inst_${inst}`, label: inst, short, filterInst: inst });
    }
    return items;
  }, [trader.favoriteInstruments]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-7">
      {/* ─── Instagram Profile Header ─── */}
      <header className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-12">
        <div className="flex items-center gap-5 sm:gap-0 self-center sm:self-start shrink-0">
          <TraderAvatar
            displayName={trader.displayName}
            avatarUrl={trader.avatarUrl}
            preset={trader.avatarPreset}
            size="2xl"
            ring
          />
        </div>

        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Username + Actions row */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h1 className="text-xl font-normal tracking-tight mp-text inline-flex items-center gap-1.5">
              <span>@{trader.username}</span>
              {trader.visibility === 'private' && (
                <Lock className="w-3.5 h-3.5 mp-faint" aria-label="Private profile" />
              )}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              {isSelf ? (
                <>
                  {onEditProfile && (
                    <button
                      type="button"
                      onClick={onEditProfile}
                      className="px-4 py-1.5 rounded-lg mp-surface-2 hover:opacity-90 border mp-border-subtle text-xs font-semibold mp-text cursor-pointer whitespace-nowrap"
                    >
                      Edit profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyHandle()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg mp-surface-2 hover:opacity-90 border mp-border-subtle text-xs font-semibold mp-text cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 mp-green" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Share handle'}</span>
                  </button>
                  {onCreatePost && (
                    <button
                      type="button"
                      onClick={onCreatePost}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer whitespace-nowrap hover:opacity-95"
                      style={{ backgroundColor: 'var(--mp-green)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New post</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleFollow()}
                    className={`px-5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      followingNow
                        ? 'mp-surface-2 border mp-border-subtle mp-text'
                        : 'text-white hover:opacity-95'
                    }`}
                    style={!followingNow ? { backgroundColor: 'var(--mp-green)' } : undefined}
                  >
                    {followingNow ? 'Following' : 'Follow'}
                  </button>

                  {isFriend ? (
                    onMessage && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose?.();
                          onMessage(trader.ownerId, trader.username, trader.displayName);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg mp-surface-2 border mp-border-subtle text-xs font-semibold mp-text cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message</span>
                      </button>
                    )
                  ) : hasOutgoingReq ? (
                    <span className="px-3.5 py-1.5 rounded-lg mp-surface-2 text-xs mp-muted whitespace-nowrap">
                      Requested
                    </span>
                  ) : (
                    onAddFriend && (
                      <button
                        type="button"
                        onClick={() => onAddFriend(trader)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg mp-surface-2 border mp-border-subtle text-xs font-semibold mp-text cursor-pointer whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add friend</span>
                      </button>
                    )
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMoreMenu((v) => !v)}
                      className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
                      aria-label="More options"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    {showMoreMenu && (
                      <div className="absolute right-0 top-9 z-20 w-40 mp-surface border mp-border rounded-xl mp-shadow py-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            void handleCopyHandle();
                          }}
                          className="w-full px-3.5 py-2 text-left mp-text hover:mp-surface-2 cursor-pointer"
                        >
                          Copy @handle
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            setShowReport(true);
                          }}
                          className="w-full px-3.5 py-2 text-left mp-red hover:mp-surface-2 cursor-pointer"
                        >
                          Report trader
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setShowMoreMenu(false);
                            await blockUser(myProfile.ownerId, trader.ownerId, trader.username);
                            onClose?.();
                          }}
                          className="w-full px-3.5 py-2 text-left mp-red hover:mp-surface-2 cursor-pointer"
                        >
                          Block trader
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Instagram stats row */}
          <div className="flex items-center gap-6 sm:gap-8 text-sm tabular-nums">
            <div>
              <span className="font-semibold mp-text">{postsDisplay}</span>{' '}
              <span className="mp-muted">posts</span>
            </div>
            <div>
              <span className="font-semibold mp-text">{followersDisplay}</span>{' '}
              <span className="mp-muted">followers</span>
            </div>
            <div>
              <span className="font-semibold mp-text">{trader.followingCount || 0}</span>{' '}
              <span className="mp-muted">following</span>
            </div>
            <div>
              <span className="font-semibold mp-text">{trader.friendsCount || 0}</span>{' '}
              <span className="mp-muted">friends</span>
            </div>
          </div>

          {/* Name, Style & Bio */}
          <div className="space-y-1 text-sm leading-snug max-w-lg">
            <div className="font-semibold mp-text">{trader.displayName}</div>
            <div className="text-xs mp-green font-medium">
              {trader.tradingStyle}
              {trader.tradingInterests?.length > 0 && (
                <span className="mp-muted font-normal">
                  {' '}
                  · {trader.tradingInterests.slice(0, 3).join(' · ')}
                </span>
              )}
            </div>
            {trader.bio ? (
              <p className="text-[13.5px] mp-text whitespace-pre-wrap pt-0.5 leading-relaxed">
                {trader.bio}
              </p>
            ) : isSelf ? (
              <p className="text-xs mp-faint italic pt-0.5">
                Add a short bio so other traders know your market focus and principles.
              </p>
            ) : null}
          </div>
        </div>
      </header>

      {/* ─── Story-Style Focus Highlights Row ─── */}
      {highlights.length > 0 && (
        <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedInstrument(null)}
            className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
          >
            <div
              className={`w-16 h-16 rounded-full p-[2.5px] transition-transform group-hover:scale-105 ${
                selectedInstrument === null ? 'mp-green-border border-2' : 'border mp-border'
              }`}
            >
              <div className="w-full h-full rounded-full mp-surface-2 flex items-center justify-center text-xs font-semibold mp-text">
                All
              </div>
            </div>
            <span className="text-[11px] mp-muted whitespace-nowrap">Everything</span>
          </button>

          {highlights.map((h) => {
            const active = selectedInstrument === h.filterInst;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() =>
                  setSelectedInstrument(active ? null : h.filterInst || null)
                }
                className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
              >
                <div
                  className={`w-16 h-16 rounded-full p-[2.5px] transition-transform group-hover:scale-105 ${
                    active ? 'border-2' : 'border mp-border'
                  }`}
                  style={active ? { borderColor: 'var(--mp-green)' } : undefined}
                >
                  <div className="w-full h-full rounded-full mp-surface-2 flex items-center justify-center font-mono text-[11px] font-bold mp-text">
                    {h.short}
                  </div>
                </div>
                <span className={`text-[11px] whitespace-nowrap ${active ? 'mp-green font-semibold' : 'mp-muted'}`}>
                  {h.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ─── Instagram 3-Tab Profile Bar ─── */}
      <div className="border-t mp-border-subtle">
        <div className="flex items-center justify-center gap-8 sm:gap-14 -mt-px">
          {(
            [
              { id: 'posts', label: 'Posts', icon: Grid3X3 },
              { id: 'charts', label: 'Charts', icon: TrendingUp },
              ...(isSelf ? [{ id: 'saved', label: 'Saved', icon: Bookmark }] : []),
            ] as Array<{ id: 'posts' | 'charts' | 'saved'; label: string; icon: typeof Grid3X3 }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 py-3.5 text-[11.5px] uppercase tracking-[0.12em] font-semibold border-t-2 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'mp-text border-current'
                    : 'mp-faint border-transparent hover:mp-muted'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ─── 3-Column Square Photo & Setup Grid ─── */}
        {loadingPosts ? (
          <div className="grid grid-cols-3 gap-1 sm:gap-3 pt-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="aspect-square rounded-lg mp-surface-2 animate-pulse" />
            ))}
          </div>
        ) : displayedPosts.length === 0 ? (
          <div className="py-14 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-16 h-16 rounded-full border-2 mp-border flex items-center justify-center mp-muted">
              {activeTab === 'saved' ? (
                <Bookmark className="w-7 h-7" />
              ) : (
                <Camera className="w-7 h-7" />
              )}
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold mp-text">
                {selectedInstrument
                  ? `No ${selectedInstrument} posts yet`
                  : activeTab === 'saved'
                  ? 'No saved posts yet'
                  : isSelf
                  ? 'Share your first setup'
                  : 'No posts yet'}
              </h3>
              <p className="text-xs mp-muted max-w-xs leading-relaxed">
                {activeTab === 'saved'
                  ? 'Bookmark posts from the Feed to revisit clean setups and lessons here.'
                  : isSelf
                  ? 'Post a chart breakdown, market reflection, or psychology lesson to build your trading grid.'
                  : `@${trader.username} hasn't published visible posts in this tab yet.`}
              </p>
            </div>
            {isSelf && activeTab !== 'saved' && onCreatePost && (
              <button
                type="button"
                onClick={onCreatePost}
                className="px-4 py-2 rounded-lg text-xs font-semibold mp-green hover:underline cursor-pointer"
              >
                Share your first post
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 sm:gap-3 pt-2">
            {displayedPosts.map((post) => {
              const firstImg = post.media?.find((m) => m.kind === 'image');
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setActivePost(post)}
                  className="relative aspect-square overflow-hidden rounded-md sm:rounded-xl border mp-border-subtle mp-surface group cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {firstImg ? (
                    <GridTileImage item={firstImg} />
                  ) : (
                    <div className="w-full h-full p-3 sm:p-4 flex flex-col justify-between bg-gradient-to-br from-emerald-500/8 via-transparent to-slate-500/10">
                      <span className="text-[10px] sm:text-[11px] font-medium mp-green capitalize truncate">
                        {post.chartMeta?.instrument || post.category}
                      </span>
                      <div className="space-y-1 min-w-0">
                        {post.title && (
                          <div className="text-[11px] sm:text-[13px] font-semibold mp-text line-clamp-2 leading-snug">
                            {post.title}
                          </div>
                        )}
                        <p className="text-[10px] sm:text-[11.5px] mp-muted line-clamp-3 leading-snug">
                          {post.body}
                        </p>
                      </div>
                      <span className="text-[9.5px] mp-faint tabular-nums">
                        {formatRelativeTime(post.createdAt)}
                      </span>
                    </div>
                  )}

                  {/* Multi-image / chart indicator */}
                  {(post.media?.length || 0) > 1 && (
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-mono">
                      +{post.media.length - 1}
                    </span>
                  )}

                  {/* Instagram hover stats scrim */}
                  <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs sm:text-sm font-semibold tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Heart className="w-4 h-4 fill-white" />
                      <span>{post.likesCount || 0}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4 fill-white" />
                      <span>{post.commentsCount || 0}</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer privacy line */}
      <p className="text-[11px] mp-faint text-center pt-2">
        Public profiles never display P&amp;L, balances, private journals, or email addresses.
      </p>

      {activePost && (
        <ProfilePostDetailModal
          post={activePost}
          myProfile={myProfile}
          isSaved={localSavedSet.has(activePost.id)}
          onClose={() => setActivePost(null)}
          onOpenLightbox={(url, item) =>
            setLightbox({
              url,
              meta: communityMediaToAttachmentMeta(item),
              label: item.name,
            })
          }
          onSavedToggle={(postId, nextSaved) => {
            setLocalSavedSet((prev) => {
              const next = new Set(prev);
              if (nextSaved) next.add(postId);
              else next.delete(postId);
              return next;
            });
          }}
        />
      )}

      {lightbox && (
        <ScreenshotLightbox items={[lightbox]} initialIndex={0} onClose={() => setLightbox(null)} />
      )}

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
  );
}
