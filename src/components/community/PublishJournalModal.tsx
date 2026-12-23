import { useEffect, useState } from 'react';
import { Globe, Lock, Send, ShieldCheck, X } from 'lucide-react';
import type { JournalEntry } from '../../types/mindpip';
import type { CommunityProfile, PostCategory, PostVisibility } from '../../types/community';
import { createCommunityPost, getCommunityProfile } from '../../lib/communityService';

/** Explicit preview modal before selectively publishing part of a Journal entry to TradeMind Community. */
export function PublishJournalModal({
  entry,
  uid,
  onClose,
}: {
  entry: JournalEntry;
  uid: string;
  onClose: () => void;
}) {
  const [profile, setProfile] = useState<CommunityProfile | null | undefined>(undefined);
  const [title, setTitle] = useState(entry.title || 'Trade reflection');
  const [category, setCategory] = useState<PostCategory>(entry.entryType === 'trade' ? 'recap' : 'psychology');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [includeBias, setIncludeBias] = useState(true);
  const [includeRationale, setIncludeRationale] = useState(true);
  const [includeLessons, setIncludeLessons] = useState(true);
  const [includeReflection, setIncludeReflection] = useState(Boolean(entry.reflection));
  const [publishing, setPublishing] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCommunityProfile(uid).then(setProfile);
  }, [uid]);

  const buildPublicBody = (): string => {
    const parts: string[] = [];
    if (includeBias && entry.beforeTrade?.marketBias) {
      parts.push(`Market Bias: ${entry.beforeTrade.marketBias}`);
    }
    if (includeRationale && entry.beforeTrade?.setupRationale) {
      parts.push(`Setup Rationale: ${entry.beforeTrade.setupRationale}`);
    }
    if (includeLessons) {
      if (entry.afterTrade?.wentWell) parts.push(`What Went Well: ${entry.afterTrade.wentWell}`);
      if (entry.afterTrade?.lessons) parts.push(`Key Lesson: ${entry.afterTrade.lessons}`);
    }
    if (includeReflection && entry.reflection) {
      parts.push(entry.reflection);
    }
    return parts.join('\n\n').trim() || 'Shared a process reflection from my trading journal.';
  };

  const previewText = buildPublicBody();

  const handlePublish = async () => {
    if (!profile) return;
    setPublishing(true);
    setError(null);
    try {
      await createCommunityPost({
        author: profile,
        category,
        visibility,
        title: title.trim() || undefined,
        body: previewText,
        tags: (entry.tags || []).slice(0, 8),
        media: [],
        chartMeta: entry.instrument
          ? {
              instrument: entry.instrument,
              areaOfInterest: includeBias ? entry.beforeTrade?.marketBias : undefined,
              invalidation: includeRationale ? entry.beforeTrade?.invalidation : undefined,
            }
          : undefined,
        sourceJournalTitle: entry.title,
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish post.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 mp-backdrop-enter" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[88vh] overflow-y-auto mp-surface border mp-border rounded-2xl p-5 mp-shadow mp-panel-enter space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold mp-text">Share to TradeMind Community</h3>
          <button type="button" onClick={onClose} className="p-1 mp-muted hover:mp-text cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {profile === undefined ? (
          <p className="text-xs mp-muted py-6 text-center">Loading your Community profile…</p>
        ) : profile === null ? (
          <div className="space-y-3 py-4 text-xs">
            <p className="mp-text">
              Open the <strong>Community</strong> section first to claim your unique @username before sharing journal reflections.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl mp-green-bg mp-green-border border font-semibold cursor-pointer"
            >
              Got it
            </button>
          </div>
        ) : done ? (
          <div className="space-y-3 py-4 text-xs">
            <p className="mp-green font-semibold">Published safely to TradeMind Community!</p>
            <p className="mp-muted">
              Only the previewed text was shared. Your P&amp;L, fees, account type, and private journal entries remain strictly private.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl mp-green-bg mp-green-border border font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="rounded-xl border mp-border mp-surface-2 px-3 py-2 flex items-start gap-2 text-[11px] mp-muted">
              <ShieldCheck className="w-4 h-4 mp-green shrink-0 mt-0.5" />
              <span>
                P&amp;L figures, fees, account details, and private check-ins are automatically excluded. Choose exactly what to share below.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium mp-muted">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PostCategory)}
                  className="w-full px-2.5 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                >
                  <option value="recap">Trade Recap</option>
                  <option value="psychology">Psychology</option>
                  <option value="analysis">Market Analysis</option>
                  <option value="education">Educational</option>
                  <option value="strategy">Strategy</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium mp-muted">Audience</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVisibility('public')}
                    className={`py-1.5 rounded-lg border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                      visibility === 'public' ? 'mp-green-bg mp-green-border font-semibold' : 'mp-border mp-surface-2 mp-muted'
                    }`}
                  >
                    <Globe className="w-3 h-3" /> Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility('friends')}
                    className={`py-1.5 rounded-lg border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                      visibility === 'friends' ? 'mp-green-bg mp-green-border font-semibold' : 'mp-border mp-surface-2 mp-muted'
                    }`}
                  >
                    <Lock className="w-3 h-3" /> Friends
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium mp-muted">Public headline</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="text-[11px] font-medium mp-muted">Include sections</div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeBias} onChange={(e) => setIncludeBias(e.target.checked)} className="accent-emerald-600" />
                <span>Market bias</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeRationale} onChange={(e) => setIncludeRationale(e.target.checked)} className="accent-emerald-600" />
                <span>Setup rationale &amp; invalidation</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeLessons} onChange={(e) => setIncludeLessons(e.target.checked)} className="accent-emerald-600" />
                <span>What went well &amp; key lessons</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={includeReflection} onChange={(e) => setIncludeReflection(e.target.checked)} className="accent-emerald-600" />
                <span>Reflection notes</span>
              </label>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-medium mp-muted">Live public preview</div>
              <div className="rounded-xl border mp-border mp-surface-2 p-3 text-xs space-y-1 max-h-40 overflow-y-auto">
                <div className="text-[11px] mp-faint">Posting as {profile.displayName} (@{profile.username})</div>
                <div className="font-semibold mp-text">{title}</div>
                <p className="mp-text whitespace-pre-wrap leading-relaxed">{previewText}</p>
              </div>
            </div>

            {error && <p className="text-xs mp-red">{error}</p>}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{publishing ? 'Publishing…' : 'Confirm & Publish'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
