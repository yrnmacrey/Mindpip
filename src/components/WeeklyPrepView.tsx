import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Layers,
  Lock,
  Mic,
  Plus,
  Search,
  Shuffle,
  Star,
  StickyNote,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ClipboardCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  FileText,
  Sparkles,
  Maximize2,
  LayoutGrid,
  Rows2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type {
  AttachmentMeta,
  ChecklistSnapshot,
  MidWeekUpdate,
  VoiceNoteMeta,
  WeeklyPairBias,
  WeeklyPairPlan,
  WeeklyPlan,
} from '../types/mindpip';
import { formatBytes, formatShortDate, getWeekStartMonday, todayISO } from '../lib/format';
import { makeId } from '../lib/firebase';
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../lib/mediaVault';
import {
  COVER_ART_STORAGE_KEY,
  getMotivatingCover,
  pickNextUnusedCoverRecipe,
} from '../lib/covers';
import { getDailyQuote, getQuoteForBook } from '../lib/quotes';
import { BookCoverFace } from './BookCoverFace';
import { BookOpenOverlay, type OpeningBookData } from './BookOpenOverlay';
import { InstrumentSelector, normalizeSymbol } from './InstrumentSelector';
import { ScreenshotLightbox, type LightboxItem } from './ScreenshotLightbox';
import {
  NOTEBOOK_FONT_SIZE_STORAGE_KEY,
  NOTEBOOK_FONT_STORAGE_KEY,
  NOTEBOOK_PAD_SIZE_STORAGE_KEY,
  NOTEBOOK_PAPER_STORAGE_KEY,
  NotebookPad,
  NotebookStyleBar,
  type NotebookFontId,
  type NotebookFontSizeId,
  type NotebookPadSizeId,
  type NotebookPaperId,
} from './NotebookPad';
import { BookChecklistEditor } from './BookChecklistEditor';
import { VoiceRecorder } from './VoiceRecorder';
import { StickyNotesBoard } from './StickyNotesBoard';

type SundayChapter = 'pairs' | 'overview' | 'midweek' | 'saturday' | 'extras';
type ShelfFilter = 'all' | 'locked' | 'drafts' | 'favorites';

const QUOTE_OFFSET_KEY = 'trademind_sunday_quote_offset_v1';

const BIAS_OPTIONS: { value: WeeklyPairBias; label: string; dot: string; tone: string }[] = [
  { value: 'Bullish', label: 'Bullish', dot: '#089981', tone: 'mp-green' },
  { value: 'Bearish', label: 'Bearish', dot: '#e0293a', tone: 'mp-red' },
  { value: 'Range / Neutral', label: 'Range / Neutral', dot: '#f59e0b', tone: 'text-amber-500' },
  { value: 'Waiting', label: 'Waiting', dot: '#787b86', tone: 'mp-muted' },
];

const AOI_SPARKS = [
  'Weekly supply',
  'Weekly demand',
  'Daily OB / FVG',
  'Liquidity sweep',
  'HTF trendline',
  'Previous week high/low',
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage errors
  }
}

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

/** Returns the Sunday preceding a Monday weekStart (weekStart - 1 day). */
function sundayForWeekStart(weekStartMonday: string): string {
  return addDaysISO(weekStartMonday, -1);
}

/** Returns the Monday weekStart for any picked date (if Sunday, returns the next day Monday). */
function weekStartForPickedDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dow = dt.getDay(); // 0 = Sun
  if (dow === 0) return addDaysISO(dateIso, 1);
  return getWeekStartMonday(dateIso);
}

function parseCoverDate(iso: string): { day: string; monthYear: string; weekday: string } {
  if (!iso) return { day: '—', monthYear: 'Undated', weekday: '' };
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { day: '—', monthYear: iso, weekday: '' };
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return { day: '—', monthYear: iso, weekday: '' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    monthYear: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
    weekday: d.toLocaleDateString('en-US', { weekday: 'long' }),
  };
}

function inferBias(raw?: string): WeeklyPairBias {
  if (!raw) return '';
  const low = raw.toLowerCase();
  if (low.includes('bull') || low.includes('long') || low.includes('buy')) return 'Bullish';
  if (low.includes('bear') || low.includes('short') || low.includes('sell')) return 'Bearish';
  if (low.includes('range') || low.includes('neutral') || low.includes('side')) return 'Range / Neutral';
  if (low.includes('wait')) return 'Waiting';
  return '';
}

/** Backwards-compatible migration from legacy comma-separated string instruments into separate pair entities. */
function hydratePairPlans(plan: WeeklyPlan['originalSundayPlan']): WeeklyPairPlan[] {
  if (Array.isArray(plan.pairPlans) && plan.pairPlans.length > 0) {
    return plan.pairPlans.map((p) => ({
      ...p,
      instrument: normalizeSymbol(p.instrument || '') || p.instrument,
      bias: p.bias || '',
      confidence: Number.isFinite(p.confidence) ? p.confidence : 7,
      areasOfInterest: p.areasOfInterest || '',
      reasons: p.reasons || '',
      awaitedConfirmation: p.awaitedConfirmation || '',
      invalidation: p.invalidation || '',
      attachmentsMeta: Array.isArray(p.attachmentsMeta) ? p.attachmentsMeta : [],
    }));
  }
  const rawList = (plan.instruments || '')
    .split(/[,;\n]+/)
    .map((s) => normalizeSymbol(s))
    .filter(Boolean);
  if (rawList.length === 0) return [];
  const legacyBias = inferBias(plan.bias);
  return rawList.map((symbol, idx) => ({
    id: `legacy_${idx}_${symbol.replace(/[^a-zA-Z0-9]/g, '')}`,
    instrument: symbol,
    bias: legacyBias,
    confidence: Number.isFinite(plan.confidence) ? Number(plan.confidence) : 7,
    areasOfInterest: idx === 0 ? plan.areasOfInterest || '' : '',
    reasons: idx === 0 ? plan.reasons || '' : '',
    awaitedConfirmation: idx === 0 ? plan.awaitedConfirmation || '' : '',
    invalidation: idx === 0 ? plan.invalidation || '' : '',
    attachmentsMeta: [],
    createdAt: plan.savedAt,
  }));
}

function getBiasMeta(bias: WeeklyPairBias) {
  return BIAS_OPTIONS.find((b) => b.value === bias) || null;
}

function buildWeekRangeLabel(weekStartMonday: string): string {
  const friday = addDaysISO(weekStartMonday, 4);
  const [sy, sm, sd] = weekStartMonday.split('-').map(Number);
  const [ey, em, ed] = friday.split('-').map(Number);
  const startDt = new Date(sy, (sm || 1) - 1, sd || 1);
  const endDt = new Date(ey, (em || 1) - 1, ed || 1);
  const s = startDt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const e = endDt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return `${s} – ${e}`;
}

/** Reusable screenshot attachment dropzone & gallery wired directly to IndexedDB + Firestore cloud mediaVault. */
interface ScreenshotZoneProps {
  vaultPrefix: string;
  attachments: AttachmentMeta[];
  onChange: (next: AttachmentMeta[]) => void;
  title: string;
  emptyHint: string;
  disabled?: boolean;
  onOpenLightbox: (items: LightboxItem[], index: number) => void;
  allowPasteFocus?: boolean;
  label?: string;
}

function ScreenshotZone({
  vaultPrefix,
  attachments,
  onChange,
  title,
  emptyHint,
  disabled = false,
  onOpenLightbox,
  allowPasteFocus = false,
  label,
}: ScreenshotZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [layout, setLayout] = useState<'wide' | 'grid'>('wide');
  const [urls, setUrls] = useState<Record<string, string>>({});
  const urlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const att of attachments) {
        if (urlsRef.current[att.id]) {
          next[att.id] = urlsRef.current[att.id];
          continue;
        }
        try {
          const blob = await getMediaBlob(att.vaultKey);
          if (blob && active) {
            next[att.id] = URL.createObjectURL(blob);
          }
        } catch {
          // ignore read errors
        }
      }
      if (active && Object.keys(next).length > 0) {
        urlsRef.current = { ...urlsRef.current, ...next };
        setUrls((prev) => ({ ...prev, ...next }));
      }
    })();
    return () => {
      active = false;
    };
  }, [attachments]);

  useEffect(() => {
    return () => {
      Object.values(urlsRef.current).forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const handleFiles = useCallback(
    async (fileList: FileList | File[] | null) => {
      if (disabled || !fileList) return;
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) return;
      setError(null);
      setUploading(true);
      const added: AttachmentMeta[] = [];
      try {
        for (const file of files) {
          if (file.size > 12 * 1024 * 1024) {
            setError('Each screenshot must be under 12 MB.');
            continue;
          }
          const id = makeId('aoi');
          const vaultKey = `${vaultPrefix}_${id}`;
          await saveMediaBlob(vaultKey, file);
          const url = URL.createObjectURL(file);
          urlsRef.current[id] = url;
          setUrls((prev) => ({ ...prev, [id]: url }));
          added.push({
            id,
            name: file.name || `Screenshot ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
            mimeType: file.type || 'image/png',
            sizeBytes: file.size,
            addedAt: new Date().toISOString(),
            caption: '',
            vaultKey,
          });
        }
        if (added.length > 0) {
          onChange([...attachments, ...added]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save screenshot.');
      } finally {
        setUploading(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    },
    [attachments, disabled, onChange, vaultPrefix]
  );

  // Support Ctrl+V paste when this zone is the focused active pair's AOI slot
  useEffect(() => {
    if (!allowPasteFocus || disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imgs: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) imgs.push(f);
        }
      }
      if (imgs.length > 0) {
        e.preventDefault();
        void handleFiles(imgs);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [allowPasteFocus, disabled, handleFiles]);

  const handleRemove = async (att: AttachmentMeta) => {
    if (disabled) return;
    try {
      await deleteMediaBlob(att.vaultKey);
    } catch {
      // ignore vault delete issues
    }
    const oldUrl = urlsRef.current[att.id];
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
      delete urlsRef.current[att.id];
    }
    onChange(attachments.filter((a) => a.id !== att.id));
  };

  const updateCaption = (id: string, caption: string) => {
    if (disabled) return;
    onChange(attachments.map((a) => (a.id === id ? { ...a, caption } : a)));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium mp-muted">
          <ImageIcon className="w-3.5 h-3.5 mp-green" />
          <span>{title}</span>
          {attachments.length > 0 && (
            <span className="font-mono text-[11px] mp-faint tabular-nums">({attachments.length})</span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {attachments.length > 1 && (
            <div className="inline-flex items-center rounded-lg border mp-border p-0.5 mp-surface">
              <button
                type="button"
                onClick={() => setLayout('wide')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  layout === 'wide' ? 'mp-green-bg' : 'mp-muted hover:mp-text'
                }`}
                title="Full-width stacked view"
              >
                <Rows2 className="w-3 h-3" />
                <span className="hidden sm:inline">Full width</span>
              </button>
              <button
                type="button"
                onClick={() => setLayout('grid')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  layout === 'grid' ? 'mp-green-bg' : 'mp-muted hover:mp-text'
                }`}
                title="Side-by-side grid view"
              >
                <LayoutGrid className="w-3 h-3" />
                <span className="hidden sm:inline">2-col</span>
              </button>
            </div>
          )}
          {!disabled && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg mp-surface-2 hover:opacity-85 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Saving…' : 'Attach screenshot'}</span>
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {error && <p className="text-xs px-3 py-2 rounded-xl mp-red-bg">{error}</p>}

      {!disabled && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            void handleFiles(e.dataTransfer?.files || null);
          }}
          className={`w-full rounded-2xl border border-dashed transition-all cursor-pointer flex items-center justify-center gap-2.5 ${
            attachments.length === 0 ? 'py-7 px-5 flex-col text-center' : 'py-2.5 px-4'
          } ${dragging ? 'mp-green-border scale-[1.005]' : 'mp-border hover:mp-green-border'}`}
          style={{ backgroundColor: dragging ? 'var(--mp-green-soft)' : 'var(--mp-surface)' }}
        >
          <ImageIcon className={`shrink-0 ${attachments.length === 0 ? 'w-5 h-5' : 'w-4 h-4'} ${dragging ? 'mp-green' : 'mp-faint'}`} />
          <p className="text-xs mp-muted">
            {dragging
              ? 'Release to attach chart screenshot'
              : emptyHint}
          </p>
        </div>
      )}

      {attachments.length === 0 && disabled && (
        <div className="rounded-xl border mp-border-subtle mp-surface-2/40 px-4 py-4 text-xs mp-faint">
          No chart screenshots attached before locking.
        </div>
      )}

      {attachments.length > 0 && (
        <div
          className={
            layout === 'wide'
              ? 'grid grid-cols-1 gap-4'
              : 'grid grid-cols-1 sm:grid-cols-2 gap-4'
          }
        >
          {attachments.map((att) => {
            const url = urls[att.id];
            const loadedItems: LightboxItem[] = attachments
              .filter((a) => Boolean(urls[a.id]))
              .map((a) => ({ url: urls[a.id], meta: a, label }));
            const openViewer = () => {
              const idx = loadedItems.findIndex((item) => item.meta.id === att.id);
              if (url && idx >= 0) onOpenLightbox(loadedItems, idx);
            };
            return (
              <div
                key={att.id}
                className="group mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm flex flex-col"
              >
                <div className="relative bg-black/5 dark:bg-black/40 overflow-hidden">
                  {url ? (
                    <button
                      type="button"
                      onClick={openViewer}
                      className="w-full block cursor-zoom-in relative focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      title="Click to open full-screen view"
                    >
                      <img
                        src={url}
                        alt={att.caption || att.name}
                        className={`w-full h-auto block mx-auto object-contain transition-transform duration-300 ${
                          layout === 'wide' ? 'max-h-[78vh]' : 'max-h-[420px]'
                        }`}
                      />
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/70 text-white text-[11px] font-medium border border-white/15 backdrop-blur-sm opacity-90 group-hover:opacity-100 transition-opacity shadow-md">
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Full screen</span>
                      </span>
                    </button>
                  ) : (
                    <div className="w-full h-56 flex items-center justify-center text-xs mp-faint">
                      Loading preview…
                    </div>
                  )}
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => void handleRemove(att)}
                      aria-label={`Remove ${att.name}`}
                      className="absolute top-3 left-3 p-1.5 rounded-lg bg-black/65 text-white border border-white/15 hover:bg-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="px-3.5 py-2.5 flex items-center gap-2 border-t mp-border-subtle">
                  {disabled ? (
                    <p className="text-xs mp-muted truncate flex-1">{att.caption || att.name}</p>
                  ) : (
                    <input
                      value={att.caption || ''}
                      onChange={(e) => updateCaption(att.id, e.target.value)}
                      placeholder="Label area of interest (e.g. 4H demand zone)…"
                      className="flex-1 min-w-0 bg-transparent text-xs mp-text placeholder:mp-faint focus:outline-none"
                    />
                  )}
                  {url && (
                    <button
                      type="button"
                      onClick={openViewer}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md mp-surface-2 hover:opacity-85 text-[11px] font-medium mp-text shrink-0 cursor-pointer"
                      aria-label="Expand screenshot"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span className="hidden sm:inline">Expand</span>
                    </button>
                  )}
                  <span className="text-[10px] font-mono mp-faint shrink-0">{formatBytes(att.sizeBytes)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Larger uncropped screenshot gallery for Mid-Week timeline entries. */
function MiniThumbStrip({
  attachments,
  label,
  onOpenLightbox,
}: {
  attachments: AttachmentMeta[];
  label?: string;
  onOpenLightbox: (items: LightboxItem[], index: number) => void;
}) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const urlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      for (const att of attachments) {
        if (urlsRef.current[att.id]) continue;
        try {
          const blob = await getMediaBlob(att.vaultKey);
          if (blob && active) {
            const u = URL.createObjectURL(blob);
            urlsRef.current[att.id] = u;
            setUrls((prev) => ({ ...prev, [att.id]: u }));
          }
        } catch {
          // ignore
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [attachments]);

  useEffect(() => {
    return () => {
      Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  if (attachments.length === 0) return null;
  const loadedItems: LightboxItem[] = attachments
    .filter((a) => Boolean(urls[a.id]))
    .map((a) => ({ url: urls[a.id], meta: a, label }));

  return (
    <div className={`grid gap-3 pt-2 ${attachments.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
      {attachments.map((att) => {
        const url = urls[att.id];
        const openViewer = () => {
          const idx = loadedItems.findIndex((item) => item.meta.id === att.id);
          if (url && idx >= 0) onOpenLightbox(loadedItems, idx);
        };
        return (
          <button
            key={att.id}
            type="button"
            onClick={openViewer}
            className="relative w-full rounded-xl overflow-hidden border mp-border bg-black/5 dark:bg-black/40 cursor-zoom-in group text-left"
            title="Click to open full-screen view"
          >
            {url ? (
              <>
                <img
                  src={url}
                  alt={att.caption || att.name}
                  className={`w-full h-auto object-contain block mx-auto ${
                    attachments.length === 1 ? 'max-h-[560px]' : 'max-h-[340px]'
                  }`}
                />
                <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/70 text-white text-[11px] font-medium border border-white/15 backdrop-blur-sm opacity-85 group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="w-3 h-3" />
                  <span className="hidden sm:inline">Full view</span>
                </span>
              </>
            ) : (
              <span className="text-xs mp-faint flex items-center justify-center h-40">Loading screenshot…</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function WeeklyPrepView() {
  const {
    user,
    weeklyPlans,
    saveWeeklyPlan,
    deleteWeeklyPlan,
    checklists,
    saveChecklist,
    theme,
    syncState,
  } = useApp();
  const isLightTheme = theme === 'light';

  const traderName = useMemo(() => {
    const dn = user?.displayName?.trim();
    if (dn) return dn;
    const local = user?.email?.split('@')[0]?.trim();
    return local || 'Trader';
  }, [user?.displayName, user?.email]);

  const currentWeekStart = getWeekStartMonday();
  const currentSundayIso = sundayForWeekStart(currentWeekStart);

  // Shelf state
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [openingBook, setOpeningBook] = useState<OpeningBookData | null>(null);
  const openingPlanIdRef = useRef<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<ShelfFilter>('all');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newSundayDate, setNewSundayDate] = useState(currentSundayIso);
  const [newWeekTitle, setNewWeekTitle] = useState('');
  const [creatingBook, setCreatingBook] = useState(false);

  // Shared cover registry (so Sunday books never repeat journal or other Sunday covers)
  const [coverOverrides, setCoverOverrides] = useState<Record<string, string>>(() =>
    readJson(COVER_ART_STORAGE_KEY, {})
  );
  const [quoteOffsets, setQuoteOffsets] = useState<Record<string, number>>(() =>
    readJson(QUOTE_OFFSET_KEY, {})
  );

  // Shared Notebook preferences (synced with Journal tab!)
  const [noteFont, setNoteFont] = useState<NotebookFontId>(() =>
    readJson(NOTEBOOK_FONT_STORAGE_KEY, 'neat')
  );
  const [notePaper, setNotePaper] = useState<NotebookPaperId>(() =>
    readJson(NOTEBOOK_PAPER_STORAGE_KEY, 'lined')
  );
  const [noteFontSize, setNoteFontSize] = useState<NotebookFontSizeId>(() =>
    readJson(NOTEBOOK_FONT_SIZE_STORAGE_KEY, 'md')
  );
  const [notePadSize, setNotePadSize] = useState<NotebookPadSizeId>(() =>
    readJson(NOTEBOOK_PAD_SIZE_STORAGE_KEY, 'standard')
  );

  useEffect(() => writeJson(NOTEBOOK_FONT_STORAGE_KEY, noteFont), [noteFont]);
  useEffect(() => writeJson(NOTEBOOK_PAPER_STORAGE_KEY, notePaper), [notePaper]);
  useEffect(() => writeJson(NOTEBOOK_FONT_SIZE_STORAGE_KEY, noteFontSize), [noteFontSize]);
  useEffect(() => writeJson(NOTEBOOK_PAD_SIZE_STORAGE_KEY, notePadSize), [notePadSize]);

  // Opened book working state
  const activePlan = useMemo(
    () => weeklyPlans.find((w) => w.id === selectedPlanId) ?? null,
    [weeklyPlans, selectedPlanId]
  );

  const [chapter, setChapter] = useState<SundayChapter>('pairs');
  const [weekLabel, setWeekLabel] = useState('');
  const [sundayDate, setSundayDate] = useState(currentSundayIso);
  const [pairPlans, setPairPlans] = useState<WeeklyPairPlan[]>([]);
  const [activePairId, setActivePairId] = useState<string | null>(null);
  const [pairsViewMode, setPairsViewMode] = useState<'focused' | 'all'>('focused');
  const [pickerSymbol, setPickerSymbol] = useState('');
  const [pairNotice, setPairNotice] = useState<string | null>(null);
  const [generalNotes, setGeneralNotes] = useState('');
  const [overviewAttachments, setOverviewAttachments] = useState<AttachmentMeta[]>([]);
  const [checklistSnapshot, setChecklistSnapshot] = useState<ChecklistSnapshot | undefined>(undefined);
  const [voiceNotesMeta, setVoiceNotesMeta] = useState<VoiceNoteMeta[]>([]);

  // Mid-week composer
  const [midNote, setMidNote] = useState('');
  const [midPairTag, setMidPairTag] = useState('General');
  const [midAttachments, setMidAttachments] = useState<AttachmentMeta[]>([]);

  // Saturday review
  const [satBehaviour, setSatBehaviour] = useState('');
  const [satReasoning, setSatReasoning] = useState('');
  const [satAdherence, setSatAdherence] = useState('');
  const [satPsych, setSatPsych] = useState('');
  const [satFocus, setSatFocus] = useState('');
  const [satAttachments, setSatAttachments] = useState<AttachmentMeta[]>([]);

  // UI confirmations & lightbox
  const [confirmLock, setConfirmLock] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ items: LightboxItem[]; index: number } | null>(null);

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => setStatusBanner((prev) => (prev === msg ? null : prev)), 2800);
  };

  // Hydrate working draft when switching active Sunday book
  useEffect(() => {
    if (!activePlan) return;
    const hydrated = hydratePairPlans(activePlan.originalSundayPlan);
    setWeekLabel(activePlan.weekLabel || `Week of ${formatShortDate(activePlan.weekStart)}`);
    setSundayDate(
      activePlan.originalSundayPlan.sundayDate || sundayForWeekStart(activePlan.weekStart)
    );
    setPairPlans(hydrated);
    setActivePairId((prev) =>
      prev && hydrated.some((p) => p.id === prev) ? prev : hydrated[0]?.id ?? null
    );
    setGeneralNotes(activePlan.originalSundayPlan.generalNotes || '');
    setOverviewAttachments(activePlan.originalSundayPlan.attachmentsMeta || []);
    setChecklistSnapshot(activePlan.checklistSnapshot);
    setVoiceNotesMeta(activePlan.voiceNotesMeta || []);
    setSatBehaviour(activePlan.saturdayEvaluation?.actualBehaviour || '');
    setSatReasoning(activePlan.saturdayEvaluation?.reasoningQuality || '');
    setSatAdherence(activePlan.saturdayEvaluation?.adherenceNotes || '');
    setSatPsych(activePlan.saturdayEvaluation?.psychPatterns || '');
    setSatFocus(activePlan.saturdayEvaluation?.nextWeekFocus || '');
    setSatAttachments(activePlan.saturdayEvaluation?.attachmentsMeta || []);
    setMidNote('');
    setMidPairTag('General');
    setMidAttachments([]);
    setConfirmLock(false);
    setConfirmDelete(false);
    setPairNotice(null);
  }, [activePlan?.id]);

  // Sort Sunday books newest first
  const sortedPlans = useMemo(() => {
    return [...weeklyPlans].sort((a, b) => {
      const da = a.originalSundayPlan.sundayDate || sundayForWeekStart(a.weekStart);
      const db = b.originalSundayPlan.sundayDate || sundayForWeekStart(b.weekStart);
      return db.localeCompare(da);
    });
  }, [weeklyPlans]);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedPlans.filter((w) => {
      if (filterMode === 'locked' && !w.isSundayLocked) return false;
      if (filterMode === 'drafts' && w.isSundayLocked) return false;
      if (filterMode === 'favorites' && !w.isFavorite) return false;
      if (!q) return true;
      const pairs = hydratePairPlans(w.originalSundayPlan);
      const hay = [
        w.weekLabel,
        w.weekStart,
        w.originalSundayPlan.sundayDate,
        w.originalSundayPlan.instruments,
        w.originalSundayPlan.generalNotes,
        pairs.map((p) => `${p.instrument} ${p.bias} ${p.areasOfInterest} ${p.reasons}`).join(' '),
        (w.midWeekUpdates || []).map((m) => m.note).join(' '),
        w.saturdayEvaluation?.actualBehaviour,
        w.saturdayEvaluation?.nextWeekFocus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sortedPlans, searchQuery, filterMode]);

  const getCoverForPlan = useCallback(
    (plan: WeeklyPlan, index: number) => {
      const key = `sunday_${plan.id}`;
      const overrides = plan.coverColor ? { ...coverOverrides, [key]: plan.coverColor } : coverOverrides;
      return getMotivatingCover(key, overrides, index + 6);
    },
    [coverOverrides]
  );

  const openBookWithAnimation = (plan: WeeklyPlan, index: number) => {
    const sDate = plan.originalSundayPlan.sundayDate || sundayForWeekStart(plan.weekStart);
    const parsed = parseCoverDate(sDate);
    const pairs = hydratePairPlans(plan.originalSundayPlan);
    const cover = getCoverForPlan(plan, index);
    const quote = getQuoteForBook(`sunday_${plan.id}`, quoteOffsets[plan.id] || 0);

    openingPlanIdRef.current = plan.id;
    setOpeningBook({
      id: plan.id,
      title: plan.weekLabel || `Week of ${formatShortDate(plan.weekStart)}`,
      day: parsed.day,
      monthYear: parsed.monthYear,
      weekday: parsed.weekday,
      accountType: 'Live',
      instrument: pairs.length > 0 ? `${pairs.length} ${pairs.length === 1 ? 'Pair' : 'Pairs'}` : 'Sunday Prep',
      statusLabel: plan.isSundayLocked ? 'Locked' : 'Draft',
      statusTone: plan.isSundayLocked ? 'win' : 'neutral',
      netAmount: null,
      currency: 'USD',
      traderName,
      cover,
      coverThemeMode: isLightTheme ? 'light' : 'dark',
      quoteText: quote.text,
      quoteAuthor: quote.author,
    });
  };

  const handleRevealBook = useCallback(() => {
    if (openingPlanIdRef.current) {
      setSelectedPlanId(openingPlanIdRef.current);
      setChapter('pairs');
    }
  }, []);

  const handleOverlayDone = useCallback(() => {
    setOpeningBook(null);
    openingPlanIdRef.current = null;
  }, []);

  const handleCreateSundayBook = async (targetSundayIso: string, customTitle?: string) => {
    setCreatingBook(true);
    try {
      const targetWeekStart = weekStartForPickedDate(targetSundayIso);
      const existing = weeklyPlans.find((w) => w.weekStart === targetWeekStart);
      if (existing) {
        setShowNewModal(false);
        const idx = sortedPlans.findIndex((p) => p.id === existing.id);
        openBookWithAnimation(existing, Math.max(0, idx));
        return;
      }

      const existingKeys = [
        ...Object.keys(coverOverrides),
        ...weeklyPlans.map((w) => `sunday_${w.id}`),
      ];
      const freshCoverRecipe = pickNextUnusedCoverRecipe(existingKeys, coverOverrides, Date.now() % 13);
      const label = customTitle?.trim() || `Week of ${buildWeekRangeLabel(targetWeekStart)}`;

      const id = await saveWeeklyPlan({
        weekStart: targetWeekStart,
        weekLabel: label,
        originalSundayPlan: {
          sundayDate: targetSundayIso,
          instruments: '',
          pairPlans: [],
          generalNotes: '',
          attachmentsMeta: [],
          savedAt: new Date().toISOString(),
        },
        midWeekUpdates: [],
        saturdayEvaluation: {},
        isSundayLocked: false,
        coverColor: freshCoverRecipe,
        isFavorite: false,
      });

      if (id) {
        const nextOverrides = { ...coverOverrides, [`sunday_${id}`]: freshCoverRecipe };
        setCoverOverrides(nextOverrides);
        writeJson(COVER_ART_STORAGE_KEY, nextOverrides);
        setShowNewModal(false);
        setNewWeekTitle('');
        setSelectedPlanId(id);
        setChapter('pairs');
        flashBanner('New Sunday book created.');
      }
    } finally {
      setCreatingBook(false);
    }
  };

  const handleShuffleCover = async (plan: WeeklyPlan) => {
    const existingKeys = [
      ...Object.keys(coverOverrides),
      ...weeklyPlans.map((w) => `sunday_${w.id}`),
    ];
    const nextRecipe = pickNextUnusedCoverRecipe(existingKeys, coverOverrides, Math.floor(Math.random() * 50) + 1);
    const nextOverrides = { ...coverOverrides, [`sunday_${plan.id}`]: nextRecipe };
    setCoverOverrides(nextOverrides);
    writeJson(COVER_ART_STORAGE_KEY, nextOverrides);
    await saveWeeklyPlan({
      ...plan,
      coverColor: nextRecipe,
    });
    flashBanner('Cover refreshed.');
  };

  const handleToggleFavorite = async (plan: WeeklyPlan) => {
    await saveWeeklyPlan({
      ...plan,
      isFavorite: !plan.isFavorite,
    });
  };

  const handleShuffleQuote = (planId: string) => {
    const next = { ...quoteOffsets, [planId]: (quoteOffsets[planId] || 0) + 1 };
    setQuoteOffsets(next);
    writeJson(QUOTE_OFFSET_KEY, next);
  };

  // Build snapshot payload preserving legacy compatibility fields
  const buildSundayPayload = (nextPairs: WeeklyPairPlan[], nextGeneral: string, nextOverviewAtts: AttachmentMeta[]): WeeklyPlan['originalSundayPlan'] => {
    const first = nextPairs[0];
    return {
      sundayDate,
      instruments: nextPairs.map((p) => p.instrument).join(', '),
      bias: first?.bias || '',
      areasOfInterest: first?.areasOfInterest || '',
      reasons: first?.reasons || '',
      awaitedConfirmation: first?.awaitedConfirmation || '',
      invalidation: first?.invalidation || '',
      confidence: first?.confidence ?? 7,
      generalNotes: nextGeneral,
      pairPlans: nextPairs,
      attachmentsMeta: nextOverviewAtts,
      savedAt: new Date().toISOString(),
    };
  };

  const handleSaveSunday = async (lock: boolean) => {
    if (!activePlan) return;
    const locked = Boolean(activePlan.isSundayLocked);
    const original = locked
      ? activePlan.originalSundayPlan
      : buildSundayPayload(pairPlans, generalNotes, overviewAttachments);

    await saveWeeklyPlan({
      ...activePlan,
      weekLabel: weekLabel.trim() || activePlan.weekLabel,
      originalSundayPlan: original,
      checklistSnapshot,
      voiceNotesMeta,
      isSundayLocked: locked || lock,
    });
    setConfirmLock(false);
    flashBanner(lock ? 'Sunday snapshot permanently locked.' : 'Sunday book saved.');
  };

  const handleAddPair = (symbolRaw: string) => {
    if (!activePlan || activePlan.isSundayLocked) return;
    const sym = normalizeSymbol(symbolRaw);
    if (!sym) return;
    const existing = pairPlans.find((p) => normalizeSymbol(p.instrument) === sym);
    if (existing) {
      setActivePairId(existing.id);
      setPairNotice(`${sym} is already in this Sunday book — jumped straight to it.`);
      window.setTimeout(() => setPairNotice(null), 2600);
      setPickerSymbol('');
      return;
    }
    const created: WeeklyPairPlan = {
      id: makeId('pair'),
      instrument: sym,
      bias: '',
      confidence: 7,
      areasOfInterest: '',
      reasons: '',
      awaitedConfirmation: '',
      invalidation: '',
      attachmentsMeta: [],
      createdAt: new Date().toISOString(),
    };
    const next = [...pairPlans, created];
    setPairPlans(next);
    setActivePairId(created.id);
    setPickerSymbol('');
    setPairNotice(null);
  };

  const updatePair = (pairId: string, patch: Partial<WeeklyPairPlan>) => {
    if (activePlan?.isSundayLocked) return;
    setPairPlans((prev) => prev.map((p) => (p.id === pairId ? { ...p, ...patch } : p)));
  };

  const movePair = (idx: number, dir: -1 | 1) => {
    if (activePlan?.isSundayLocked) return;
    const target = idx + dir;
    if (target < 0 || target >= pairPlans.length) return;
    const copy = [...pairPlans];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setPairPlans(copy);
  };

  const removePair = (pairId: string) => {
    if (activePlan?.isSundayLocked) return;
    const next = pairPlans.filter((p) => p.id !== pairId);
    setPairPlans(next);
    if (activePairId === pairId) {
      setActivePairId(next[0]?.id ?? null);
    }
  };

  const handleAppendMidWeek = async () => {
    if (!activePlan || (!midNote.trim() && midAttachments.length === 0)) return;
    const newUpdate: MidWeekUpdate = {
      id: makeId('mw'),
      timestamp: new Date().toISOString(),
      note: midNote.trim(),
      pairTag: midPairTag === 'General' ? '' : midPairTag,
      attachmentsMeta: midAttachments,
    };
    await saveWeeklyPlan({
      ...activePlan,
      midWeekUpdates: [...(activePlan.midWeekUpdates || []), newUpdate],
    });
    setMidNote('');
    setMidAttachments([]);
    flashBanner('Mid-week update appended.');
  };

  const handleRemoveMidWeek = async (updateId: string) => {
    if (!activePlan) return;
    await saveWeeklyPlan({
      ...activePlan,
      midWeekUpdates: (activePlan.midWeekUpdates || []).filter((u) => u.id !== updateId),
    });
  };

  const handleSaveSaturday = async () => {
    if (!activePlan) return;
    await saveWeeklyPlan({
      ...activePlan,
      saturdayEvaluation: {
        actualBehaviour: satBehaviour,
        reasoningQuality: satReasoning,
        adherenceNotes: satAdherence,
        psychPatterns: satPsych,
        nextWeekFocus: satFocus,
        attachmentsMeta: satAttachments,
        evaluatedAt: new Date().toISOString(),
      },
    });
    flashBanner('Saturday review saved.');
  };

  const handleChecklistChange = async (next: ChecklistSnapshot, immediate?: boolean) => {
    setChecklistSnapshot(next);
    if (immediate && activePlan) {
      await saveWeeklyPlan({
        ...activePlan,
        checklistSnapshot: next,
      });
    }
  };

  const handleVoiceChange = async (next: VoiceNoteMeta[]) => {
    setVoiceNotesMeta(next);
    if (activePlan) {
      await saveWeeklyPlan({
        ...activePlan,
        voiceNotesMeta: next,
      });
    }
  };

  const handleDeleteBook = async () => {
    if (!activePlan) return;
    await deleteWeeklyPlan(activePlan.id);
    setSelectedPlanId(null);
    setConfirmDelete(false);
  };

  // Full-screen edge-to-edge lightbox overlay
  const lightboxEl = lightbox && (
    <ScreenshotLightbox
      items={lightbox.items}
      initialIndex={lightbox.index}
      onClose={() => setLightbox(null)}
    />
  );

  // ─── Render Single Pair Entity Card ───────────────────────────────────────
  const renderPairCard = (pair: WeeklyPairPlan, idx: number, locked: boolean, isFocusedCard: boolean) => {
    const biasMeta = getBiasMeta(pair.bias);
    return (
      <article
        key={pair.id}
        className="mp-surface border mp-border rounded-2xl p-5 md:p-6 space-y-5 mp-shadow-sm mp-panel-enter"
      >
        {/* Pair Entity Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b mp-border-subtle">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: biasMeta?.dot || 'var(--mp-text-faint)' }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold font-mono tracking-tight mp-text">{pair.instrument}</h3>
                {biasMeta && (
                  <span className={`text-xs font-medium ${biasMeta.tone}`}>{biasMeta.label}</span>
                )}
                <span className="text-[11px] font-mono mp-faint tabular-nums">
                  Confidence {pair.confidence}/10
                </span>
              </div>
              <p className="text-[11px] mp-faint">
                Pair entity {idx + 1} of {pairPlans.length}
                {(pair.attachmentsMeta?.length || 0) > 0 &&
                  ` · ${pair.attachmentsMeta?.length} AOI screenshot${pair.attachmentsMeta?.length === 1 ? '' : 's'}`}
              </p>
            </div>
          </div>

          {!locked && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => movePair(idx, -1)}
                disabled={idx === 0}
                aria-label="Move pair earlier"
                title="Move earlier"
                className="p-1.5 rounded-lg mp-faint hover:mp-surface-2 hover:mp-text disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => movePair(idx, 1)}
                disabled={idx === pairPlans.length - 1}
                aria-label="Move pair later"
                title="Move later"
                className="p-1.5 rounded-lg mp-faint hover:mp-surface-2 hover:mp-text disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removePair(pair.id)}
                aria-label={`Remove ${pair.instrument}`}
                title="Remove pair"
                className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-red-bg cursor-pointer ml-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Bias Selector & Confidence Slider */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium mp-muted">Directional bias</span>
            <div className="flex flex-wrap gap-1.5">
              {BIAS_OPTIONS.map((opt) => {
                const active = pair.bias === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={locked}
                    onClick={() => updatePair(pair.id, { bias: active ? '' : opt.value })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border transition-all cursor-pointer disabled:cursor-default ${
                      active
                        ? 'mp-green-border mp-surface-2 font-semibold mp-text shadow-sm'
                        : 'border-transparent mp-surface-2/60 mp-muted hover:mp-text'
                    }`}
                  >
                    {opt.value === 'Bullish' && <TrendingUp className="w-3.5 h-3.5 mp-green" />}
                    {opt.value === 'Bearish' && <TrendingDown className="w-3.5 h-3.5 mp-red" />}
                    {opt.value === 'Range / Neutral' && <Minus className="w-3.5 h-3.5 text-amber-500" />}
                    {opt.value === 'Waiting' && <Clock className="w-3.5 h-3.5 mp-faint" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium mp-muted">Setup conviction / confidence</span>
              <span className="font-mono font-semibold mp-text tabular-nums">{pair.confidence} / 10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              disabled={locked}
              value={pair.confidence}
              onChange={(e) => updatePair(pair.id, { confidence: Number(e.target.value) })}
              className="w-full accent-[#089981] cursor-pointer disabled:cursor-default"
            />
          </div>
        </div>

        {/* AOI Screenshot Attachment Zone */}
        <div className="rounded-2xl mp-bg border mp-border-subtle p-4">
          <ScreenshotZone
            vaultPrefix={`wp_${activePlan?.id || 'draft'}_${pair.id}`}
            attachments={pair.attachmentsMeta || []}
            onChange={(next) => updatePair(pair.id, { attachmentsMeta: next })}
            title={`${pair.instrument} — Area of Interest screenshots`}
            emptyHint="Drag & drop chart screenshots here, click to upload, or press Ctrl+V to paste directly."
            disabled={locked}
            allowPasteFocus={isFocusedCard}
            label={`${pair.instrument} AOI`}
            onOpenLightbox={(items, index) => setLightbox({ items, index })}
          />
        </div>

        {/* Quick AOI Sparks */}
        {!locked && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] mp-faint mr-1">
              <Sparkles className="w-3 h-3 mp-green" /> Quick tags:
            </span>
            {AOI_SPARKS.map((spark) => (
              <button
                key={spark}
                type="button"
                onClick={() => {
                  const sep = pair.areasOfInterest.trim() ? ' · ' : '';
                  updatePair(pair.id, { areasOfInterest: `${pair.areasOfInterest.trim()}${sep}${spark}` });
                }}
                className="px-2.5 py-1 text-[11px] rounded-lg mp-surface-2 mp-muted hover:mp-text hover:mp-green-bg transition-colors cursor-pointer"
              >
                + {spark}
              </button>
            ))}
          </div>
        )}

        {/* Tactile Notebook Pads for this Pair */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <NotebookPad
            label="Area of interest"
            hint="levels, zones, structure"
            value={pair.areasOfInterest}
            onChange={(v) => updatePair(pair.id, { areasOfInterest: v })}
            placeholder={`Key ${pair.instrument} levels, supply/demand zones, weekly highs/lows…`}
            rows={4}
            font={noteFont}
            paper={notePaper}
            fontSize={noteFontSize}
            padSize={notePadSize}
            disabled={locked}
          />
          <NotebookPad
            label="Why this pair & narrative"
            hint="HTF story"
            value={pair.reasons}
            onChange={(v) => updatePair(pair.id, { reasons: v })}
            placeholder={`What is the higher-timeframe story on ${pair.instrument}?`}
            rows={4}
            font={noteFont}
            paper={notePaper}
            fontSize={noteFontSize}
            padSize={notePadSize}
            disabled={locked}
          />
          <NotebookPad
            label="Awaited confirmation"
            hint="before entering"
            value={pair.awaitedConfirmation}
            onChange={(v) => updatePair(pair.id, { awaitedConfirmation: v })}
            placeholder="Exact price action, liquidity sweep, or structure shift required…"
            rows={3}
            font={noteFont}
            paper={notePaper}
            fontSize={noteFontSize}
            padSize={notePadSize}
            disabled={locked}
          />
          <NotebookPad
            label="Invalidation condition"
            hint="when idea is wrong"
            value={pair.invalidation}
            onChange={(v) => updatePair(pair.id, { invalidation: v })}
            placeholder="What candle close or break cancels this Sunday thesis?"
            rows={3}
            font={noteFont}
            paper={notePaper}
            fontSize={noteFontSize}
            padSize={notePadSize}
            disabled={locked}
          />
        </div>
      </article>
    );
  };

  // ─── MODE B: Opened Sunday Book ───────────────────────────────────────────
  if (activePlan) {
    const locked = Boolean(activePlan.isSundayLocked);
    const parsedSunday = parseCoverDate(sundayDate);
    const bookQuote = getQuoteForBook(`sunday_${activePlan.id}`, quoteOffsets[activePlan.id] || 0);
    const activePairIndex = pairPlans.findIndex((p) => p.id === activePairId);
    const focusedPair = activePairIndex >= 0 ? pairPlans[activePairIndex] : pairPlans[0] || null;

    const totalAoiShots =
      pairPlans.reduce((sum, p) => sum + (p.attachmentsMeta?.length || 0), 0) +
      overviewAttachments.length;

    const CHAPTER_TABS: { id: SundayChapter; num: string; label: string; count?: number }[] = [
      { id: 'pairs', num: '01', label: 'Pairs & AOI', count: pairPlans.length },
      { id: 'overview', num: '02', label: 'Outlook & Checklist' },
      { id: 'midweek', num: '03', label: 'Mid-Week', count: activePlan.midWeekUpdates?.length || 0 },
      { id: 'saturday', num: '04', label: 'Saturday Review' },
      { id: 'extras', num: '05', label: 'Voice & Stickies', count: voiceNotesMeta.length || undefined },
    ];

    return (
      <div className="h-full flex flex-col overflow-hidden mp-doodle-bg mp-text mp-view-enter">
        {/* Sticky Top Book Toolbar */}
        <header className="shrink-0 px-4 md:px-8 py-3 border-b mp-border-subtle mp-surface/95 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedPlanId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium mp-surface-2 hover:opacity-85 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sunday Shelf</span>
            </button>
            <div className="min-w-0">
              {locked ? (
                <p className="text-sm font-semibold truncate mp-text">{weekLabel}</p>
              ) : (
                <input
                  value={weekLabel}
                  onChange={(e) => setWeekLabel(e.target.value)}
                  className="bg-transparent text-sm font-semibold mp-text focus:outline-none focus:border-b mp-green-border max-w-[260px] truncate"
                  aria-label="Sunday book title"
                />
              )}
              <p className="text-[11px] font-mono mp-faint truncate">
                Sunday {formatShortDate(sundayDate)} · {buildWeekRangeLabel(activePlan.weekStart)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {statusBanner && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg mp-green-bg text-[11px] font-medium mp-panel-enter">
                <Check className="w-3 h-3" /> {statusBanner}
              </span>
            )}
            {syncState === 'saving' && (
              <span className="text-[11px] mp-faint font-mono px-2">Saving…</span>
            )}

            <button
              type="button"
              onClick={() => void handleToggleFavorite(activePlan)}
              aria-label="Toggle favourite Sunday book"
              title="Favourite"
              className={`p-2 rounded-xl border mp-border-subtle cursor-pointer transition-colors ${
                activePlan.isFavorite ? 'text-amber-400 mp-surface-2' : 'mp-faint hover:mp-surface-2 hover:mp-text'
              }`}
            >
              <Star className="w-3.5 h-3.5" fill={activePlan.isFavorite ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={() => void handleShuffleCover(activePlan)}
              title="Generate a fresh unique cover"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs mp-surface-2 mp-muted hover:mp-text cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span className="hidden md:inline">New cover</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Delete Sunday book"
                aria-label="Delete Sunday book"
                className="p-2 rounded-xl mp-faint hover:mp-red hover:mp-red-bg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-xl mp-red-bg px-2 py-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => void handleDeleteBook()}
                  className="font-semibold hover:underline cursor-pointer"
                >
                  Confirm
                </button>
                <span className="opacity-50">|</span>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="opacity-80 hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            {locked ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-medium mp-green-bg border mp-green-border">
                <Lock className="w-3.5 h-3.5" />
                <span>Snapshot locked</span>
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleSaveSunday(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium mp-surface-2 hover:opacity-85 cursor-pointer"
                >
                  Save draft
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLock(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold mp-shadow-sm cursor-pointer"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Sunday</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Scrollable Opened Book Body */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
          <div className="max-w-5xl mx-auto space-y-6 pb-14">
            {/* Inline Lock Confirmation Drawer */}
            {confirmLock && !locked && (
              <div className="mp-surface border mp-green-border rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 mp-shadow mp-panel-enter">
                <div className="space-y-1 max-w-xl">
                  <p className="text-sm font-semibold mp-text inline-flex items-center gap-2">
                    <Lock className="w-4 h-4 mp-green" /> Lock this Sunday snapshot permanently?
                  </p>
                  <p className="text-xs mp-muted leading-relaxed">
                    Once locked, all {pairPlans.length} Sunday pair plans, directional biases, AOI notes, and attached screenshots become read-only so you can honestly compare Saturday&apos;s review against your real Sunday thinking. Mid-week updates, Saturday review, voice notes, checklists, and stickies stay editable.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmLock(false)}
                    className="px-3.5 py-2 text-xs rounded-xl mp-surface-2 mp-muted hover:mp-text cursor-pointer"
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveSunday(true)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                    style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                  >
                    Yes, lock permanently
                  </button>
                </div>
              </div>
            )}

            {/* Inside-Book Editorial Opening Header (Quote Lives INSIDE!) */}
            <section className="mp-surface border mp-border rounded-3xl p-6 md:p-7 mp-shadow-sm space-y-5">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
                <div className="flex items-end gap-4 min-w-0">
                  <span className="font-cover-display text-5xl md:text-6xl font-bold tabular-nums leading-[0.82] mp-text shrink-0">
                    {parsedSunday.day}
                  </span>
                  <div className="pb-1 space-y-0.5 min-w-0">
                    <p className="font-mono text-xs uppercase font-semibold tracking-[0.14em] mp-green">
                      {parsedSunday.weekday} · {parsedSunday.monthYear}
                    </p>
                    <h1 className="text-xl md:text-2xl font-bold mp-text truncate">{weekLabel}</h1>
                    <p className="text-xs mp-faint">
                      {pairPlans.length} {pairPlans.length === 1 ? 'pair' : 'pairs'} planned · {totalAoiShots} chart screenshot{totalAoiShots === 1 ? '' : 's'}
                      {locked ? ' · Original snapshot sealed' : ' · Editable draft'}
                    </p>
                  </div>
                </div>

                <div className="max-w-md md:text-right space-y-1">
                  <p className="font-signature text-xl md:text-2xl mp-green leading-snug">
                    &ldquo;{bookQuote.text}&rdquo;
                  </p>
                  <div className="flex md:justify-end items-center gap-2 text-xs mp-muted">
                    <span className="font-hand text-base">— {bookQuote.author}</span>
                    <button
                      type="button"
                      onClick={() => handleShuffleQuote(activePlan.id)}
                      title="Show another quote inside this book"
                      className="p-1 rounded-md mp-faint hover:mp-text hover:mp-surface-2 cursor-pointer"
                    >
                      <Shuffle className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Chapter Navigation Tabs */}
              <nav className="flex flex-wrap gap-1.5 pt-4 border-t mp-border-subtle">
                {CHAPTER_TABS.map((t) => {
                  const active = chapter === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setChapter(t.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs border transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'mp-green-bg mp-green-border font-semibold mp-shadow-sm'
                          : 'border-transparent mp-surface-2/60 mp-muted hover:mp-text'
                      }`}
                    >
                      <span className="font-mono text-[10px] opacity-75">{t.num}</span>
                      <span>{t.label}</span>
                      {typeof t.count === 'number' && t.count > 0 && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md mp-surface mp-text tabular-nums">
                          {t.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </section>

            {/* Shared Notebook Font / Paper / Size Bar (matches Journal tab!) */}
            {chapter !== 'extras' && (
              <NotebookStyleBar
                font={noteFont}
                paper={notePaper}
                fontSize={noteFontSize}
                padSize={notePadSize}
                onFontChange={setNoteFont}
                onPaperChange={setNotePaper}
                onFontSizeChange={setNoteFontSize}
                onPadSizeChange={setNotePadSize}
              />
            )}

            {/* ── CHAPTER 01: SEPARATE SELECTABLE PAIRS & AOI SCREENSHOTS ── */}
            {chapter === 'pairs' && (
              <div className="space-y-5 mp-panel-enter">
                {/* Add Pair Entity Bar (searchable InstrumentSelector — never type comma-separated pairs!) */}
                {!locked && (
                  <section className="mp-surface border mp-border rounded-2xl p-4 md:p-5 mp-shadow-sm space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div className="flex-1 space-y-1.5">
                        <label className="text-xs font-semibold mp-text block">
                          Add a pair as its own dedicated entity
                        </label>
                        <p className="text-[11px] mp-faint">
                          Select each instrument from the menu — every pair gets its own bias, confidence, AOI screenshots, and notebook pads.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <div className="flex-1 sm:w-64">
                          <InstrumentSelector
                            value={pickerSymbol}
                            onChange={(sym) => {
                              setPickerSymbol(sym);
                              if (sym) handleAddPair(sym);
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddPair(pickerSymbol)}
                          disabled={!pickerSymbol}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 shrink-0"
                          style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                    {pairNotice && (
                      <p className="text-xs px-3 py-2 rounded-xl mp-green-bg">{pairNotice}</p>
                    )}
                  </section>
                )}

                {/* Pair Selector Pills + Focused/All View Toggle */}
                {pairPlans.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {pairPlans.map((p) => {
                        const isSel = pairsViewMode === 'focused' && (activePairId === p.id || (!activePairId && p === focusedPair));
                        const bm = getBiasMeta(p.bias);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setActivePairId(p.id);
                              setPairsViewMode('focused');
                            }}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs border transition-all cursor-pointer ${
                              isSel
                                ? 'mp-surface mp-green-border mp-text font-semibold shadow-sm'
                                : 'border-transparent mp-surface-2/70 mp-muted hover:mp-text'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: bm?.dot || 'var(--mp-text-faint)' }}
                            />
                            <span className="font-mono font-semibold">{p.instrument}</span>
                            {p.bias && (
                              <span className={`text-[10.5px] hidden sm:inline ${bm?.tone || 'mp-faint'}`}>
                                {p.bias === 'Range / Neutral' ? 'Range' : p.bias}
                              </span>
                            )}
                            {(p.attachmentsMeta?.length || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-mono mp-faint">
                                <ImageIcon className="w-3 h-3" />
                                {p.attachmentsMeta?.length}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {pairPlans.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPairsViewMode((m) => (m === 'focused' ? 'all' : 'focused'))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-medium mp-surface-2 mp-muted hover:mp-text cursor-pointer"
                      >
                        {pairsViewMode === 'focused' ? (
                          <>
                            <Layers className="w-3.5 h-3.5" />
                            <span>View all ({pairPlans.length})</span>
                          </>
                        ) : (
                          <>
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            <span>Focus one pair</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Pair Cards or Empty State */}
                {pairPlans.length === 0 ? (
                  <div className="mp-surface border border-dashed mp-border rounded-3xl p-10 text-center space-y-3">
                    <BookOpen className="w-8 h-8 mx-auto mp-green opacity-80" />
                    <h3 className="text-base font-semibold mp-text">No pairs selected for this Sunday yet</h3>
                    <p className="text-xs mp-muted max-w-md mx-auto leading-relaxed">
                      Pick your first currency pair, gold, or custom instrument from the selector above. Each pair opens as its own focused chapter with AOI chart screenshots and ruled notebook pads.
                    </p>
                  </div>
                ) : pairsViewMode === 'focused' && focusedPair ? (
                  renderPairCard(focusedPair, Math.max(0, activePairIndex), locked, true)
                ) : (
                  <div className="space-y-5">
                    {pairPlans.map((p, idx) => renderPairCard(p, idx, locked, idx === 0))}
                  </div>
                )}

                {!locked && pairPlans.length > 0 && (
                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveSunday(false)}
                      className="px-4 py-2 rounded-xl text-xs font-medium mp-surface-2 hover:opacity-85 cursor-pointer"
                    >
                      Save Sunday draft
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmLock(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock Sunday snapshot</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── CHAPTER 02: GENERAL WEEKLY OUTLOOK & PRE-WEEK CHECKLIST ── */}
            {chapter === 'overview' && (
              <div className="space-y-6 mp-panel-enter">
                <section className="mp-surface border mp-border rounded-2xl p-5 md:p-6 space-y-5 mp-shadow-sm">
                  <div className="space-y-0.5">
                    <h2 className="text-base font-semibold mp-text">Overall Weekly Market Outlook</h2>
                    <p className="text-xs mp-faint">
                      Big-picture news catalysts, DXY tone, risk plan, and personal mindset heading into Monday.
                    </p>
                  </div>

                  <NotebookPad
                    label="Sunday Weekly Outlook & Game Plan"
                    hint="macro, news, rules"
                    value={generalNotes}
                    onChange={setGeneralNotes}
                    placeholder="Key red-folder news events, overall risk cap for the week, what patience looks like this week…"
                    rows={7}
                    font={noteFont}
                    paper={notePaper}
                    fontSize={noteFontSize}
                    padSize={notePadSize}
                    showWordCount
                    featured
                    disabled={locked}
                  />

                  <div className="rounded-2xl mp-bg border mp-border-subtle p-4">
                    <ScreenshotZone
                      vaultPrefix={`wp_${activePlan.id}_overview`}
                      attachments={overviewAttachments}
                      onChange={setOverviewAttachments}
                      title="Overview / DXY / Calendar screenshots"
                      emptyHint="Attach your economic calendar snapshot or macro chart (drag & drop or click)."
                      disabled={locked}
                      label="Sunday Overview"
                      onOpenLightbox={(items, index) => setLightbox({ items, index })}
                    />
                  </div>

                  {!locked && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleSaveSunday(false)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                      >
                        Save outlook
                      </button>
                    </div>
                  )}
                </section>

                <section className="mp-surface border mp-border rounded-2xl p-5 md:p-6 space-y-4 mp-shadow-sm">
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 mp-green" />
                    <div>
                      <h2 className="text-base font-semibold mp-text">Pre-Week Preparation Checklist</h2>
                      <p className="text-xs mp-faint">
                        Reuse your saved journal checklists or add Sunday prep checks right here.
                      </p>
                    </div>
                  </div>
                  <BookChecklistEditor
                    snapshot={checklistSnapshot}
                    templates={checklists}
                    strategyName="Sunday Prep"
                    onChange={(next, immediate) => void handleChecklistChange(next, immediate)}
                    onSaveAsTemplate={async (name, items) => {
                      await saveChecklist({
                        name,
                        description: 'Saved from Sunday Weekly Prep book',
                        items: items.map((it, order) => ({
                          id: it.id,
                          label: it.label,
                          mandatory: it.mandatory,
                          order,
                        })),
                      });
                    }}
                  />
                </section>
              </div>
            )}

            {/* ── CHAPTER 03: MID-WEEK UPDATES (ALWAYS APPENDABLE) ── */}
            {chapter === 'midweek' && (
              <div className="space-y-5 mp-panel-enter">
                <section className="mp-surface border mp-border rounded-2xl p-5 md:p-6 space-y-4 mp-shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold mp-text">Mid-Week Updates</h2>
                      <p className="text-xs mp-faint">
                        Appended cleanly with timestamps — your original Sunday plan stays untouched.
                      </p>
                    </div>
                    <select
                      value={midPairTag}
                      onChange={(e) => setMidPairTag(e.target.value)}
                      className="text-xs px-3 py-1.5 rounded-xl border mp-border mp-surface-2 mp-text font-mono"
                    >
                      <option value="General">General market</option>
                      {pairPlans.map((p) => (
                        <option key={p.id} value={p.instrument}>
                          {p.instrument}
                        </option>
                      ))}
                    </select>
                  </div>

                  <NotebookPad
                    label="Log mid-week shift or updated read"
                    hint="never overwrites Sunday"
                    value={midNote}
                    onChange={setMidNote}
                    placeholder="Price swept Asian low earlier than expected, shifting focus to NY pullback…"
                    rows={4}
                    font={noteFont}
                    paper={notePaper}
                    fontSize={noteFontSize}
                    padSize={notePadSize}
                  />

                  <div className="rounded-2xl mp-bg border mp-border-subtle p-4">
                    <ScreenshotZone
                      vaultPrefix={`wp_${activePlan.id}_mw`}
                      attachments={midAttachments}
                      onChange={setMidAttachments}
                      title="Mid-week chart screenshots (optional)"
                      emptyHint="Attach an updated mid-week chart screenshot if structure shifted."
                      label="Mid-Week"
                      onOpenLightbox={(items, index) => setLightbox({ items, index })}
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleAppendMidWeek()}
                      disabled={!midNote.trim() && midAttachments.length === 0}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40"
                      style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Append update</span>
                    </button>
                  </div>
                </section>

                <section className="space-y-3">
                  {(activePlan.midWeekUpdates || []).length === 0 ? (
                    <div className="mp-surface border border-dashed mp-border rounded-2xl p-8 text-center text-xs mp-faint">
                      No mid-week updates appended yet.
                    </div>
                  ) : (
                    (activePlan.midWeekUpdates || [])
                      .slice()
                      .reverse()
                      .map((u) => (
                        <article
                          key={u.id}
                          className="mp-surface border mp-border rounded-2xl p-4 md:p-5 mp-shadow-sm space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[11px] font-mono">
                              <span className="mp-faint">
                                {new Date(u.timestamp).toLocaleString('en-GB', {
                                  weekday: 'short',
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {u.pairTag && (
                                <span className="px-2 py-0.5 rounded-md mp-green-bg font-semibold">
                                  {u.pairTag}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleRemoveMidWeek(u.id)}
                              aria-label="Delete update"
                              className="p-1 rounded-md mp-faint hover:mp-red cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {u.note && (
                            <p className="text-sm mp-text whitespace-pre-wrap leading-relaxed">{u.note}</p>
                          )}
                          {u.attachmentsMeta && u.attachmentsMeta.length > 0 && (
                            <MiniThumbStrip
                              attachments={u.attachmentsMeta}
                              label={u.pairTag ? `Mid-Week · ${u.pairTag}` : 'Mid-Week Update'}
                              onOpenLightbox={(items, index) => setLightbox({ items, index })}
                            />
                          )}
                        </article>
                      ))
                  )}
                </section>
              </div>
            )}

            {/* ── CHAPTER 04: SATURDAY EVALUATION ── */}
            {chapter === 'saturday' && (
              <section className="mp-surface border mp-border rounded-2xl p-5 md:p-6 space-y-5 mp-shadow-sm mp-panel-enter">
                <div className="space-y-0.5">
                  <h2 className="text-base font-semibold mp-text">Saturday Evaluation &amp; Reflection</h2>
                  <p className="text-xs mp-faint">
                    Compare how price actually moved against your locked Sunday snapshot — focus on reasoning quality, not just outcomes.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <NotebookPad
                    label="Actual market behaviour vs Sunday plan"
                    value={satBehaviour}
                    onChange={setSatBehaviour}
                    placeholder="Where did price respect your AOIs? Where did it behave differently?"
                    rows={5}
                    font={noteFont}
                    paper={notePaper}
                    fontSize={noteFontSize}
                    padSize={notePadSize}
                  />
                  <NotebookPad
                    label="Quality of reasoning"
                    hint="separate from outcome"
                    value={satReasoning}
                    onChange={setSatReasoning}
                    placeholder="Was your Sunday thesis logical based on the data available then?"
                    rows={5}
                    font={noteFont}
                    paper={notePaper}
                    fontSize={noteFontSize}
                    padSize={notePadSize}
                  />
                  <NotebookPad
                    label="Adherence & emotional patterns"
                    value={satAdherence}
                    onChange={setSatAdherence}
                    placeholder="Did you wait for confirmations or chase mid-week moves?"
                    rows={4}
                    font={noteFont}
                    paper={notePaper}
                    fontSize={noteFontSize}
                    padSize={notePadSize}
                  />
                  <NotebookPad
                    label="Psychology observations"
                    value={satPsych}
                    onChange={setSatPsych}
                    placeholder="Which moods, fears, or habits showed up most this week?"
                    rows={4}
                    font={noteFont}
                    paper={notePaper}
                    fontSize={noteFontSize}
                    padSize={notePadSize}
                  />
                </div>

                <NotebookPad
                  label="Single concrete focus for next week"
                  hint="one clear goal"
                  value={satFocus}
                  onChange={setSatFocus}
                  placeholder="Write the one habit or rule you will execute with excellence next week…"
                  rows={3}
                  font={noteFont}
                  paper={notePaper}
                  fontSize={noteFontSize}
                  padSize={notePadSize}
                  featured
                />

                <div className="rounded-2xl mp-bg border mp-border-subtle p-4">
                  <ScreenshotZone
                    vaultPrefix={`wp_${activePlan.id}_sat`}
                    attachments={satAttachments}
                    onChange={setSatAttachments}
                    title="End-of-week chart comparison screenshots"
                    emptyHint="Attach Friday close screenshots to compare directly against your Sunday AOIs."
                    label="Saturday Review"
                    onOpenLightbox={(items, index) => setLightbox({ items, index })}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleSaveSaturday()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                  >
                    Save Saturday evaluation
                  </button>
                </div>
              </section>
            )}

            {/* ── CHAPTER 05: VOICE NOTES & STICKY NOTES / STICKERS ── */}
            {chapter === 'extras' && (
              <div className="space-y-6 mp-panel-enter">
                <section className="mp-surface border mp-border rounded-2xl p-5 md:p-6 space-y-4 mp-shadow-sm">
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4 mp-green" />
                    <div>
                      <h2 className="text-base font-semibold mp-text">Sunday Voice Memos</h2>
                      <p className="text-xs mp-faint">
                        Talk through your weekly market read naturally and save it inside this Sunday book.
                      </p>
                    </div>
                  </div>
                  <VoiceRecorder
                    entryId={`weekly_${activePlan.id}`}
                    voiceNotes={voiceNotesMeta}
                    onChange={(next) => void handleVoiceChange(next)}
                  />
                </section>

                <section className="mp-surface border mp-border rounded-2xl p-5 md:p-6 space-y-4 mp-shadow-sm">
                  <div className="flex items-center gap-2">
                    <StickyNote className="w-4 h-4 mp-green" />
                    <div>
                      <h2 className="text-base font-semibold mp-text">Sticky Notes &amp; Stickers</h2>
                      <p className="text-xs mp-faint">
                        Stick reminders, affirmations, or quick mid-week thoughts right inside this Sunday book.
                      </p>
                    </div>
                  </div>
                  <StickyNotesBoard entryId={`weekly_${activePlan.id}`} />
                </section>
              </div>
            )}
          </div>
        </div>

        {lightboxEl}
      </div>
    );
  }

  // ─── MODE A: Sunday Book Library / Bookshelf ──────────────────────────────
  const dailyQuote = getDailyQuote(todayISO());
  const lockedCount = weeklyPlans.filter((w) => w.isSundayLocked).length;
  const totalPairsPlanned = weeklyPlans.reduce(
    (sum, w) => sum + hydratePairPlans(w.originalSundayPlan).length,
    0
  );
  const currentExists = weeklyPlans.some((w) => w.weekStart === currentWeekStart);

  return (
    <div className="h-full overflow-y-auto px-5 md:px-10 py-8 mp-doodle-bg mp-text mp-view-enter">
      <div className="max-w-6xl mx-auto space-y-8 pb-12">
        {/* Bookshelf Editorial Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b mp-border-subtle">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-[0.18em] mp-green flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Weekly Prep Library · EAT (UTC+3)</span>
            </p>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mp-text">Sunday Books</h1>
            <p className="text-sm mp-muted leading-relaxed">
              Every Sunday snapshot rests on your shelf as its own hardcover book — open one Sunday at a time to plan separate pairs, attach AOI screenshots, write on lined pads, and lock your weekly bias.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-3 shrink-0">
            <div className="sm:text-right max-w-sm">
              <p className="font-signature text-xl mp-green leading-snug">
                &ldquo;{dailyQuote.text}&rdquo;
              </p>
              <p className="font-hand text-sm mp-muted">— {dailyQuote.author}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!currentExists && (
                <button
                  type="button"
                  disabled={creatingBook}
                  onClick={() => void handleCreateSundayBook(currentSundayIso)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold mp-shadow-sm cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Start this Sunday ({formatShortDate(currentSundayIso)})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setNewSundayDate(currentSundayIso);
                  setShowNewModal(true);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  currentExists ? 'mp-shadow-sm' : 'mp-surface-2 mp-text hover:opacity-85'
                }`}
                style={currentExists ? { backgroundColor: 'var(--mp-green)', color: '#fff' } : undefined}
              >
                <Calendar className="w-4 h-4" />
                <span>{currentExists ? 'New Sunday Book' : 'Pick another Sunday'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Quiet Bookshelf Metrics */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {[
            { label: 'Sunday Books', value: weeklyPlans.length, icon: BookOpen },
            { label: 'Locked Snapshots', value: lockedCount, icon: Lock },
            { label: 'Pairs Planned', value: totalPairsPlanned, icon: Layers },
            {
              label: 'Latest Sunday',
              value: sortedPlans[0]
                ? formatShortDate(
                    sortedPlans[0].originalSundayPlan.sundayDate ||
                      sundayForWeekStart(sortedPlans[0].weekStart)
                  )
                : 'None yet',
              icon: Calendar,
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="mp-surface border mp-border rounded-2xl px-4 py-3.5 mp-shadow-sm flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[11px] mp-faint">{stat.label}</p>
                  <p className="text-lg font-bold font-mono tabular-nums mp-text truncate">{stat.value}</p>
                </div>
                <Icon className="w-4 h-4 mp-green opacity-75 shrink-0" />
              </div>
            );
          })}
        </section>

        {/* Search & Shelf Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 mp-faint absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pair, Sunday date, or note…"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border mp-border mp-surface mp-text"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All books' },
                { id: 'locked', label: 'Locked' },
                { id: 'drafts', label: 'Drafts' },
                { id: 'favorites', label: 'Favourites' },
              ] as { id: ShelfFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs border transition-colors cursor-pointer ${
                  filterMode === f.id
                    ? 'mp-green-bg mp-green-border font-semibold'
                    : 'border-transparent mp-surface-2/70 mp-muted hover:mp-text'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Hardcover Sunday Bookshelf Grid */}
        {filteredPlans.length === 0 ? (
          <div className="mp-surface border border-dashed mp-border rounded-3xl p-12 text-center space-y-4 mp-shadow-sm">
            <BookOpen className="w-10 h-10 mx-auto mp-green opacity-80" />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold mp-text">
                {weeklyPlans.length === 0 ? 'Your Sunday shelf is ready' : 'No matching Sunday books'}
              </h2>
              <p className="text-xs mp-muted max-w-md mx-auto leading-relaxed">
                {weeklyPlans.length === 0
                  ? 'Create your first Sunday Book to start planning individual pairs with AOI chart screenshots, lined writing pads, voice memos, and sticky reminders.'
                  : 'Try clearing your search or switching shelf filters.'}
              </p>
            </div>
            {weeklyPlans.length === 0 && (
              <button
                type="button"
                disabled={creatingBook}
                onClick={() => void handleCreateSundayBook(currentSundayIso)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
              >
                <Plus className="w-4 h-4" />
                <span>Create first Sunday Book</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredPlans.map((plan, idx) => {
              const sDate = plan.originalSundayPlan.sundayDate || sundayForWeekStart(plan.weekStart);
              const parsed = parseCoverDate(sDate);
              const pairs = hydratePairPlans(plan.originalSundayPlan);
              const cover = getCoverForPlan(plan, idx);
              const pal = isLightTheme ? cover.light : cover.dark;
              const previewPairs = pairs
                .slice(0, 2)
                .map((p) => p.instrument)
                .join(' · ');
              const extraCount = Math.max(0, pairs.length - 2);
              const shotCount =
                pairs.reduce((s, p) => s + (p.attachmentsMeta?.length || 0), 0) +
                (plan.originalSundayPlan.attachmentsMeta?.length || 0);

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => openBookWithAnimation(plan, idx)}
                  style={{ '--mp-i': idx, borderColor: pal.border } as React.CSSProperties}
                  className="group relative aspect-[3/4] rounded-2xl overflow-hidden border text-left mp-book-card mp-stagger mp-shadow cursor-pointer"
                >
                  <BookCoverFace
                    cover={cover}
                    themeMode={isLightTheme ? 'light' : 'dark'}
                    compact
                    dateDay={parsed.day}
                    dateMonthYear={parsed.monthYear}
                    metaLabel="Sunday Book"
                    topRight={
                      <div className="flex items-center gap-1.5">
                        {plan.isFavorite && (
                          <Star className="w-3.5 h-3.5 text-amber-400 drop-shadow" fill="currentColor" />
                        )}
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md backdrop-blur-xs"
                          style={{
                            color: plan.isSundayLocked ? pal.statusWin : pal.ink,
                            backgroundColor: isLightTheme ? 'rgba(255,255,255,0.72)' : 'rgba(0,0,0,0.42)',
                          }}
                        >
                          {plan.isSundayLocked ? <Lock className="w-2.5 h-2.5" /> : <FileText className="w-2.5 h-2.5" />}
                          {plan.isSundayLocked ? 'Locked' : 'Draft'}
                        </span>
                      </div>
                    }
                    bottomFooter={
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          {pairs.length > 0 ? `${previewPairs}${extraCount > 0 ? ` +${extraCount}` : ''}` : 'No pairs yet'}
                        </span>
                        <span className="shrink-0 opacity-85 flex items-center gap-1.5">
                          {shotCount > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <ImageIcon className="w-2.5 h-2.5" />
                              {shotCount}
                            </span>
                          )}
                          <span>{pairs.length}p</span>
                        </span>
                      </div>
                    }
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Sunday Book Modal */}
      {showNewModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowNewModal(false)}
          className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 mp-backdrop-enter"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mp-surface border mp-border rounded-3xl p-6 md:p-7 max-w-md w-full space-y-5 mp-shadow mp-panel-enter"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider mp-green">New hardcover volume</p>
                <h2 className="text-xl font-bold mp-text">Create Sunday Book</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-xl mp-faint hover:mp-surface-2 hover:mp-text cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <label className="block space-y-1.5">
                <span className="font-medium mp-muted">Sunday date</span>
                <input
                  type="date"
                  value={newSundayDate}
                  onChange={(e) => setNewSundayDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface-2 font-mono mp-text"
                />
                <span className="text-[11px] mp-faint block">
                  Opens trading week: {buildWeekRangeLabel(weekStartForPickedDate(newSundayDate))}
                </span>
              </label>

              <label className="block space-y-1.5">
                <span className="font-medium mp-muted">Book title (optional)</span>
                <input
                  value={newWeekTitle}
                  onChange={(e) => setNewWeekTitle(e.target.value)}
                  placeholder={`Week of ${buildWeekRangeLabel(weekStartForPickedDate(newSundayDate))}`}
                  className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface-2 mp-text"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-xl text-xs mp-surface-2 mp-muted hover:mp-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingBook}
                onClick={() => void handleCreateSundayBook(newSundayDate, newWeekTitle)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{creatingBook ? 'Binding book…' : 'Open Sunday Book'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Hardcover Book Opening Transition */}
      {openingBook && (
        <BookOpenOverlay
          book={openingBook}
          onRevealUnderlying={handleRevealBook}
          onComplete={handleOverlayDone}
        />
      )}

      {lightboxEl}
    </div>
  );
}
