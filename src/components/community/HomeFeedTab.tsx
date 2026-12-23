import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Flag,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Pin,
  Repeat2,
  Send,
  Share2,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  communityMediaToAttachmentMeta,
  type CommunityMediaItem,
  type CommunityPost,
  type CommunityProfile,
  type FeedFilter,
  type FollowEdge,
  type Friendship,
  type PostCategory,
  type PostChartMeta,
  type PostComment,
  type PostVisibility,
  type SavedPostItem,
} from '../../types/community';
import {
  addPostComment,
  createCommunityPost,
  deleteCommunityPost,
  formatRelativeTime,
  hasUserLikedPost,
  repostCommunityPost,
  savePostToCollection,
  subscribePostComments,
  togglePostLike,
  togglePostPin,
  unsavePost,
} from '../../lib/communityService';
import { uploadSharedMedia } from '../../lib/sharedMediaVault';
import { ScreenshotLightbox, type LightboxItem } from '../ScreenshotLightbox';
import {
  ReportModal,
  SharedMediaAudio,
  SharedMediaImage,
  SimpleVoiceRecorderButton,
  TraderAvatar,
} from './CommunityShared';

const POST_CATEGORIES: Array<{ id: PostCategory; label: string }> = [
  { id: 'analysis', label: 'Market Analysis' },
  { id: 'chart', label: 'Chart Screenshot' },
  { id: 'psychology', label: 'Psychology' },
  { id: 'education', label: 'Educational' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'recap', label: 'Trade Recap' },
  { id: 'discussion', label: 'Question / Discussion' },
  { id: 'voice', label: 'Voice Note' },
  { id: 'video', label: 'Video' },
];

const FEED_FILTERS: Array<{ id: FeedFilter; label: string }> = [
  { id: 'for_you', label: 'For You' },
  { id: 'following', label: 'Following' },
  { id: 'friends', label: 'Friends' },
  { id: 'educational', label: 'Educational' },
  { id: 'discussions', label: 'Market Discussions' },
  { id: 'saved', label: 'Saved' },
];

export function PostComposer({
  profile,
  communityId,
  communityName,
  onCreated,
}: {
  profile: CommunityProfile;
  communityId?: string;
  communityName?: string;
  onCreated?: () => void;
}) {
  const [category, setCategory] = useState<PostCategory>('analysis');
  const [visibility, setVisibility] = useState<PostVisibility>(communityId ? 'community' : 'public');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [showChartMeta, setShowChartMeta] = useState(false);
  const [instrument, setInstrument] = useState('');
  const [timeframe, setTimeframe] = useState('');
  const [bias, setBias] = useState<'Bullish' | 'Bearish' | 'Neutral' | 'Range'>('Neutral');
  const [aoi, setAoi] = useState('');
  const [invalidation, setInvalidation] = useState('');

  const [pendingMedia, setPendingMedia] = useState<Array<{ file: Blob; name: string; kind: 'image' | 'audio'; durationSec?: number; preview?: string }>>([]);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImageFiles = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files)
      .slice(0, Math.max(0, 6 - pendingMedia.length))
      .map((f) => ({
        file: f,
        name: f.name,
        kind: 'image' as const,
        preview: URL.createObjectURL(f),
      }));
    setPendingMedia((prev) => [...prev, ...next]);
    if (next.length > 0 && category === 'analysis') setCategory('chart');
  };

  const handleVoiceRecorded = (blob: Blob, durationSec: number) => {
    setPendingMedia((prev) => [
      ...prev,
      { file: blob, name: `voice_note_${Date.now()}.webm`, kind: 'audio', durationSec },
    ]);
    if (category === 'analysis') setCategory('voice');
  };

  const removePending = (idx: number) => {
    setPendingMedia((prev) => {
      const target = prev[idx];
      if (target?.preview) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const submit = async () => {
    if (!body.trim() && pendingMedia.length === 0) {
      setError('Write a reflection or attach a chart/voice note first.');
      return;
    }
    setPosting(true);
    setError(null);
    try {
      const uploaded: CommunityMediaItem[] = [];
      for (const item of pendingMedia) {
        const meta = await uploadSharedMedia(
          item.file,
          item.name,
          item.kind,
          visibility === 'public' ? 'public' : 'public',
          [profile.ownerId],
          { durationSec: item.durationSec }
        );
        uploaded.push(meta);
      }

      const chartMeta: PostChartMeta | undefined =
        showChartMeta && (instrument || timeframe || aoi || invalidation)
          ? {
              instrument: instrument.trim().toUpperCase() || undefined,
              timeframe: timeframe.trim().toUpperCase() || undefined,
              bias,
              areaOfInterest: aoi.trim() || undefined,
              invalidation: invalidation.trim() || undefined,
            }
          : undefined;

      await createCommunityPost({
        author: profile,
        category,
        visibility: communityId ? 'community' : visibility,
        communityId,
        communityName,
        title: title.trim() || undefined,
        body: body.trim() || 'Shared an attachment.',
        tags: tagsRaw.split(/[,\s#]+/).filter(Boolean),
        media: uploaded,
        videoUrl: videoUrl.trim() || undefined,
        chartMeta,
      });

      pendingMedia.forEach((m) => m.preview && URL.revokeObjectURL(m.preview));
      setTitle('');
      setBody('');
      setTagsRaw('');
      setVideoUrl('');
      setPendingMedia([]);
      setInstrument('');
      setTimeframe('');
      setAoi('');
      setInvalidation('');
      setShowChartMeta(false);
      onCreated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish post.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="mp-surface border mp-border rounded-2xl p-4 space-y-3">
      <div className="flex items-start gap-3">
        <TraderAvatar
          displayName={profile.displayName}
          avatarUrl={profile.avatarUrl}
          preset={profile.avatarPreset}
        />
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PostCategory)}
              className="px-2.5 py-1 rounded-lg border mp-border mp-surface-2 text-[11px] font-medium mp-text focus:outline-none"
            >
              {POST_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {!communityId && (
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as PostVisibility)}
                className="px-2.5 py-1 rounded-lg border mp-border mp-surface-2 text-[11px] mp-muted focus:outline-none"
              >
                <option value="public">Public</option>
                <option value="friends">Friends only</option>
              </select>
            )}
            <button
              type="button"
              onClick={() => setShowChartMeta((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                showChartMeta ? 'mp-green-bg mp-green-border font-semibold' : 'mp-border mp-surface-2 mp-muted'
              }`}
            >
              + Chart context
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            placeholder="Optional headline (e.g. XAU/USD H4 liquidity sweep review)"
            className="w-full px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
          />

          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share market analysis, a lesson learned, psychology reflection, or a thoughtful question…"
            className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text resize-none focus:outline-none leading-relaxed"
          />

          {showChartMeta && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-xl border mp-border mp-surface-2">
              <input
                type="text"
                value={instrument}
                onChange={(e) => setInstrument(e.target.value)}
                placeholder="Pair (XAU/USD)"
                className="px-2.5 py-1.5 rounded-lg border mp-border mp-surface text-[11px] mp-text focus:outline-none"
              />
              <input
                type="text"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                placeholder="TF (H4 / M15)"
                className="px-2.5 py-1.5 rounded-lg border mp-border mp-surface text-[11px] mp-text focus:outline-none"
              />
              <select
                value={bias}
                onChange={(e) => setBias(e.target.value as typeof bias)}
                className="px-2.5 py-1.5 rounded-lg border mp-border mp-surface text-[11px] mp-text focus:outline-none"
              >
                <option value="Neutral">Neutral</option>
                <option value="Bullish">Bullish</option>
                <option value="Bearish">Bearish</option>
                <option value="Range">Range</option>
              </select>
              <input
                type="text"
                value={aoi}
                onChange={(e) => setAoi(e.target.value)}
                placeholder="Area of interest"
                className="px-2.5 py-1.5 rounded-lg border mp-border mp-surface text-[11px] mp-text focus:outline-none"
              />
              <input
                type="text"
                value={invalidation}
                onChange={(e) => setInvalidation(e.target.value)}
                placeholder="Invalidation note (optional)"
                className="col-span-2 sm:col-span-4 px-2.5 py-1.5 rounded-lg border mp-border mp-surface text-[11px] mp-text focus:outline-none"
              />
            </div>
          )}

          {category === 'video' && (
            <div className="flex items-center gap-2">
              <Video className="w-3.5 h-3.5 mp-muted shrink-0" />
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="Paste video link (https://…)"
                className="flex-1 px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              />
            </div>
          )}

          {pendingMedia.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingMedia.map((m, i) => (
                <div key={i} className="relative rounded-xl border mp-border mp-surface-2 p-1.5 flex items-center gap-2">
                  {m.kind === 'image' && m.preview ? (
                    <img src={m.preview} alt={m.name} className="w-16 h-12 object-cover rounded-lg" />
                  ) : (
                    <span className="text-[11px] mp-text px-2">Voice note ({m.durationSec}s)</span>
                  )}
                  <button
                    type="button"
                    onClick={() => removePending(i)}
                    className="p-1 rounded-full bg-black/70 text-white cursor-pointer"
                    aria-label="Remove attachment"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border mp-border mp-surface-2 text-xs mp-muted hover:mp-text cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Chart</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleImageFiles(e.target.files)}
                />
              </label>
              <SimpleVoiceRecorderButton onRecorded={handleVoiceRecorded} disabled={posting} />
              <input
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="#tags"
                className="w-28 sm:w-36 px-2.5 py-1.5 rounded-lg border mp-border mp-surface-2 text-[11px] mp-text focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={posting}
              onClick={submit}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{posting ? 'Publishing…' : 'Publish'}</span>
            </button>
          </div>
          {error && <p className="text-xs mp-red">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export function PostCard({
  post,
  profile,
  isSaved,
  canModerate = false,
  onSelectAuthor,
  onOpenLightbox,
}: {
  post: CommunityPost;
  profile: CommunityProfile;
  isSaved: boolean;
  canModerate?: boolean;
  onSelectAuthor?: (uid: string) => void;
  onOpenLightbox: (url: string, item: CommunityMediaItem) => void;
}) {
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; username: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [busyLike, setBusyLike] = useState(false);

  useEffect(() => {
    setLikesCount(post.likesCount || 0);
  }, [post.likesCount]);

  useEffect(() => {
    let active = true;
    hasUserLikedPost(post.id, profile.ownerId).then((res) => {
      if (active) setLiked(res);
    });
    return () => {
      active = false;
    };
  }, [post.id, profile.ownerId]);

  useEffect(() => {
    if (!showComments) return;
    return subscribePostComments(post.id, setComments);
  }, [showComments, post.id]);

  const handleLike = async () => {
    if (busyLike) return;
    setBusyLike(true);
    try {
      const next = await togglePostLike(post, profile, liked);
      setLiked(next);
      setLikesCount((c) => Math.max(0, c + (next ? 1 : -1)));
    } finally {
      setBusyLike(false);
    }
  };

  const handleSave = async () => {
    if (isSaved) await unsavePost(profile.ownerId, post.id);
    else await savePostToCollection(profile.ownerId, post.id, post.category === 'education' ? 'Study Notes' : 'Saved Posts');
  };

  const handleRepost = async () => {
    await repostCommunityPost(post, profile);
    setShareNote('Reposted to your feed');
    window.setTimeout(() => setShareNote(null), 2400);
  };

  const handleShareCopy = async () => {
    const text = `${post.authorDisplayName} (@${post.authorUsername}): ${post.title || post.body.slice(0, 120)}`;
    try {
      await navigator.clipboard.writeText(text);
      setShareNote('Copied note summary');
      window.setTimeout(() => setShareNote(null), 2400);
    } catch {
      setShareNote('Copy unavailable');
    }
  };

  const submitComment = async () => {
    if (!commentText.trim()) return;
    await addPostComment(
      post,
      profile,
      commentText,
      replyTo ? { parentCommentId: replyTo.id, username: replyTo.username } : undefined
    );
    setCommentText('');
    setReplyTo(null);
  };

  const images = (post.media || []).filter((m) => m.kind === 'image');
  const audios = (post.media || []).filter((m) => m.kind === 'audio');
  const canDelete = post.authorId === profile.ownerId || canModerate;

  return (
    <article className="mp-surface border mp-border rounded-2xl p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectAuthor?.(post.authorId)}
            className="cursor-pointer shrink-0"
          >
            <TraderAvatar
              displayName={post.authorDisplayName}
              avatarUrl={post.authorAvatar}
              preset={post.authorAvatarPreset}
            />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <button
                type="button"
                onClick={() => onSelectAuthor?.(post.authorId)}
                className="text-xs font-semibold mp-text hover:underline cursor-pointer truncate"
              >
                {post.authorDisplayName}
              </button>
              <span className="text-[11px] mp-muted">@{post.authorUsername}</span>
              <span className="text-[11px] mp-faint">· {formatRelativeTime(post.createdAt)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-[11px] mp-muted">
              <span className="capitalize">{post.category}</span>
              {post.communityName && (
                <>
                  <span aria-hidden="true" className="opacity-45">·</span>
                  <span className="mp-green font-medium">{post.communityName}</span>
                </>
              )}
              {post.sourceJournalTitle && (
                <>
                  <span aria-hidden="true" className="opacity-45">·</span>
                  <span className="mp-faint">From journal</span>
                </>
              )}
              {post.pinned && (
                <>
                  <span aria-hidden="true" className="opacity-45">·</span>
                  <span className="inline-flex items-center gap-0.5 mp-green font-medium">
                    <Pin className="w-3 h-3" /> Pinned
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canModerate && (
            <button
              type="button"
              onClick={() => togglePostPin(post.id, !post.pinned)}
              className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
              title={post.pinned ? 'Unpin' : 'Pin post'}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
          )}
          {canDelete ? (
            <button
              type="button"
              onClick={() => deleteCommunityPost(post.id, post.authorId)}
              className="p-1.5 rounded-lg mp-muted hover:mp-red hover:mp-surface-2 cursor-pointer"
              title="Delete post"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowReport(true)}
              className="p-1.5 rounded-lg mp-muted hover:mp-red hover:mp-surface-2 cursor-pointer"
              title="Report post"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="space-y-2">
        {post.title && <h3 className="text-sm font-semibold mp-text leading-snug">{post.title}</h3>}
        <p className="text-xs mp-text whitespace-pre-wrap leading-relaxed">{post.body}</p>

        {post.repostOfSnippet && (
          <div className="rounded-xl border mp-border mp-surface-2 p-3 text-xs space-y-1">
            <div className="text-[11px] mp-muted">Reposted from @{post.repostOfAuthorUsername}</div>
            <p className="mp-text leading-relaxed">{post.repostOfSnippet}</p>
          </div>
        )}

        {post.chartMeta && (
          <div className="flex flex-wrap gap-2 p-2.5 rounded-xl border mp-border mp-surface-2 text-[11px]">
            {post.chartMeta.instrument && (
              <span className="font-semibold mp-text">{post.chartMeta.instrument}</span>
            )}
            {post.chartMeta.timeframe && <span className="mp-muted">TF: {post.chartMeta.timeframe}</span>}
            {post.chartMeta.bias && <span className="mp-green font-medium">{post.chartMeta.bias}</span>}
            {post.chartMeta.areaOfInterest && (
              <span className="mp-muted">AOI: {post.chartMeta.areaOfInterest}</span>
            )}
            {post.chartMeta.invalidation && (
              <span className="mp-red">Invalidation: {post.chartMeta.invalidation}</span>
            )}
          </div>
        )}

        {post.videoUrl && /^https?:\/\//i.test(post.videoUrl) && (
          <div className="rounded-xl border mp-border mp-surface-2 px-3 py-2 flex items-center gap-2 text-xs">
            <Video className="w-3.5 h-3.5 mp-green shrink-0" />
            <span className="truncate mp-muted flex-1">{post.videoUrl}</span>
          </div>
        )}

        {images.length > 0 && (
          <div className={images.length === 1 ? 'space-y-2' : 'grid grid-cols-1 sm:grid-cols-2 gap-2'}>
            {images.map((img) => (
              <SharedMediaImage key={img.id} item={img} onOpenLightbox={onOpenLightbox} />
            ))}
          </div>
        )}

        {audios.map((aud) => (
          <SharedMediaAudio key={aud.id} item={aud} />
        ))}

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {post.tags.map((tag) => (
              <span key={tag} className="text-[11px] mp-green">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t mp-border-subtle">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={handleLike}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs cursor-pointer transition-colors ${
              liked ? 'mp-red font-semibold' : 'mp-muted hover:mp-surface-2'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
            <span className="font-mono tabular-nums">{likesCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs mp-muted hover:mp-surface-2 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">{post.commentsCount || 0}</span>
          </button>
          <button
            type="button"
            onClick={handleRepost}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs mp-muted hover:mp-surface-2 cursor-pointer"
            title="Repost"
          >
            <Repeat2 className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">{post.repostsCount || 0}</span>
          </button>
          <button
            type="button"
            onClick={handleShareCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs mp-muted hover:mp-surface-2 cursor-pointer"
            title="Copy summary"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {shareNote && <span className="text-[11px] mp-green">{shareNote}</span>}
          <button
            type="button"
            onClick={handleSave}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs cursor-pointer ${
              isSaved ? 'mp-green font-semibold' : 'mp-muted hover:mp-surface-2'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Comments */}
      {showComments && (
        <div className="pt-2 border-t mp-border-subtle space-y-2.5">
          {comments.length === 0 ? (
            <p className="text-[11px] mp-faint">No comments yet. Add a thoughtful perspective.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-xl border mp-border mp-surface-2 px-3 py-2 text-xs space-y-1 ${
                    c.parentCommentId ? 'ml-5' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold mp-text">{c.authorDisplayName}</span>
                      <span className="text-[10px] mp-muted">@{c.authorUsername}</span>
                      <span className="text-[10px] mp-faint">· {formatRelativeTime(c.createdAt)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo({ id: c.id, username: c.authorUsername })}
                      className="text-[10px] mp-green hover:underline cursor-pointer shrink-0"
                    >
                      Reply
                    </button>
                  </div>
                  <p className="mp-text leading-relaxed">
                    {c.replyToUsername && (
                      <span className="mp-green font-medium mr-1">@{c.replyToUsername}</span>
                    )}
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          )}

          {replyTo && (
            <div className="flex items-center justify-between text-[11px] mp-muted px-2">
              <span>Replying to @{replyTo.username}</span>
              <button type="button" onClick={() => setReplyTo(null)} className="mp-red cursor-pointer">
                Cancel
              </button>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitComment();
                }
              }}
              placeholder="Write a comment…"
              className="flex-1 px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
            />
            <button
              type="button"
              onClick={submitComment}
              className="px-3 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
            >
              Send
            </button>
          </div>
        </div>
      )}

      {showReport && (
        <ReportModal
          reporterId={profile.ownerId}
          reporterUsername={profile.username}
          targetType="post"
          targetId={post.id}
          targetLabel="post"
          onClose={() => setShowReport(false)}
        />
      )}
    </article>
  );
}

export function HomeFeedTab({
  profile,
  posts,
  following,
  friendships,
  savedPosts,
  blockedIds,
  onSelectAuthor,
}: {
  profile: CommunityProfile;
  posts: CommunityPost[];
  following: FollowEdge[];
  friendships: Friendship[];
  savedPosts: SavedPostItem[];
  blockedIds: Set<string>;
  onSelectAuthor: (uid: string) => void;
}) {
  const [filter, setFilter] = useState<FeedFilter>('for_you');
  const [lightbox, setLightbox] = useState<{ items: LightboxItem[]; index: number } | null>(null);

  const followingSet = useMemo(() => new Set(following.map((f) => f.followeeId)), [following]);
  const friendSet = useMemo(() => {
    const s = new Set<string>();
    friendships.forEach((f) => {
      f.memberIds.forEach((id) => {
        if (id !== profile.ownerId) s.add(id);
      });
    });
    return s;
  }, [friendships, profile.ownerId]);
  const savedSet = useMemo(() => new Set(savedPosts.map((s) => s.postId)), [savedPosts]);

  const filteredPosts = useMemo(() => {
    const visible = posts.filter((p) => !blockedIds.has(p.authorId));
    switch (filter) {
      case 'following':
        return visible.filter((p) => followingSet.has(p.authorId) || p.authorId === profile.ownerId);
      case 'friends':
        return visible.filter((p) => friendSet.has(p.authorId) || p.authorId === profile.ownerId);
      case 'educational':
        return visible.filter((p) => ['education', 'strategy', 'psychology'].includes(p.category));
      case 'discussions':
        return visible.filter((p) => ['discussion', 'analysis', 'chart', 'recap'].includes(p.category));
      case 'saved':
        return visible.filter((p) => savedSet.has(p.id));
      default:
        return visible;
    }
  }, [posts, blockedIds, filter, followingSet, friendSet, savedSet, profile.ownerId]);

  const openLightbox = (url: string, item: CommunityMediaItem) => {
    setLightbox({
      items: [{ url, meta: communityMediaToAttachmentMeta(item), label: item.caption || item.name }],
      index: 0,
    });
  };

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4">
      <PostComposer profile={profile} />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FEED_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-xl border text-xs whitespace-nowrap cursor-pointer transition-colors ${
              filter === f.id
                ? 'mp-green-bg mp-green-border font-semibold'
                : 'mp-border mp-surface mp-muted hover:mp-text'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredPosts.length === 0 ? (
        <div className="mp-surface border mp-border rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-medium mp-text">No posts in this feed yet</p>
          <p className="text-xs mp-muted">
            {filter === 'saved'
              ? 'Save thoughtful analysis or educational posts to build your personal library.'
              : filter === 'friends'
              ? 'Connect with friends by exact @username to see their posts here.'
              : filter === 'following'
              ? 'Follow traders from Explore to curate your reading feed.'
              : 'Be the first to share a chart analysis, psychology reflection, or trading question.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              profile={profile}
              isSaved={savedSet.has(post.id)}
              onSelectAuthor={onSelectAuthor}
              onOpenLightbox={openLightbox}
            />
          ))}
        </div>
      )}

      {lightbox && (
        <ScreenshotLightbox
          items={lightbox.items}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
