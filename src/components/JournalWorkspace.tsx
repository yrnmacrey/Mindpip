import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  Mic,
  Trash2,
  Image as ImageIcon,
  Download,
  History,
  Save,
  Upload,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Star,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  X,
  RefreshCw,
  Check,
  Maximize2,
  ZoomIn,
  Share2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type {
  AttachmentMeta,
  CheckInPhase,
  ChecklistSnapshot,
  EntryAccountType,
  EntryType,
  ExecutionQuality,
  JournalEntry,
  NotebookCategory,
  RuleAdherence,
  TradeDirection,
  TradeOutcome,
} from '../types/mindpip';
import { formatMoney, nowTimeHM, todayISO, formatShortDate, netRealised } from '../lib/format';
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../lib/mediaVault';
import { makeId } from '../lib/firebase';
import { VoiceRecorder } from './VoiceRecorder';
import { BookOpenOverlay, type OpeningBookData } from './BookOpenOverlay';
import { BookCoverFace } from './BookCoverFace';
import { InstrumentSelector } from './InstrumentSelector';
import { NotebookSidebar, type ShelfScope } from './NotebookSidebar';
import { BookChecklistEditor } from './BookChecklistEditor';
import {
  CORE_PRE_ENTRY_ITEMS,
  buildSnapshotFromTemplate,
  resolvePreEntryChecklist,
} from '../lib/checklistHelpers';
import { PublishJournalModal } from './community/PublishJournalModal';
import { getDailyQuote, getQuoteForBook } from '../lib/quotes';
import {
  COVER_ART_STORAGE_KEY,
  MOTIVATING_COVERS,
  getMotivatingCover,
  isCoverRecipe,
  pickNextUnusedCoverRecipe,
} from '../lib/covers';
import { recordPetActivity } from '../lib/streakPet';
import { diffJournalEntries, upsertPendingJournalOp } from '../lib/journalSyncQueue';
import { StreakPetWidget } from './StreakPetWidget';
import { StickyNotesBoard } from './StickyNotesBoard';
import { ScreenshotLightbox, type LightboxItem } from './ScreenshotLightbox';
import {
  NotebookPad,
  NotebookStyleBar,
  NOTEBOOK_FONT_STORAGE_KEY,
  NOTEBOOK_PAPER_STORAGE_KEY,
  NOTEBOOK_FONT_SIZE_STORAGE_KEY,
  NOTEBOOK_PAD_SIZE_STORAGE_KEY,
  type NotebookFontId,
  type NotebookPaperId,
  type NotebookFontSizeId,
  type NotebookPadSizeId,
} from './NotebookPad';

type BookViewTab = 'book' | 'review' | 'history';
type ChapterKey = 'before' | 'checklist' | 'during' | 'after' | 'voice' | 'stickies';

interface JournalWorkspaceProps {
  initialEntryId?: string | null;
  onEntryOpened?: () => void;
  onOpenChecklists?: () => void;
}

const RECENT_STORAGE_KEY = 'mindpip_recent_pages';
const COVER_STORAGE_KEY = 'mindpip_cover_colors';
const SIDEBAR_OPEN_KEY = 'mindpip_nb_sidebar_open';
const QUOTE_OFFSET_KEY = 'trademind_quote_offsets';

const BIAS_CHIPS = ['Bullish', 'Bearish', 'Ranging', 'Choppy', 'Wait & see'];
const MOOD_CHIPS = ['Calm', 'Focused', 'Confident', 'Curious', 'Anxious', 'Impatient', 'FOMO', 'Tired'];
const WENT_WELL_SPARKS = [
  'Waited for setup',
  'Respected stop-loss',
  'Sized properly',
  'Stayed calm',
  'Clean exit',
  'Checked checklist first',
];
const WENT_WRONG_SPARKS = [
  'Entered early',
  'Moved stop-loss',
  'Oversized',
  'Chased price',
  'Exited too soon',
  'Skipped checklist',
];
const TAG_SPARKS = ['patience', 'A+', 'london', 'ny', 'lesson', 'breakout'];

function appendSpark(current: string, spark: string): string {
  const trimmed = current.trim();
  if (!trimmed) return spark;
  if (trimmed.toLowerCase().includes(spark.toLowerCase())) return current;
  return `${trimmed}, ${spark}`;
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 5) return 'Quiet night session';
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function getProgressEncouragement(pct: number): string {
  if (pct === 0) return 'Fresh page ready';
  if (pct <= 25) return 'Nice start — keep going';
  if (pct <= 60) return 'Finding your flow';
  if (pct < 100) return 'Almost complete';
  return 'Beautifully logged';
}

function computeStreakAndWeek(entries: JournalEntry[]): {
  streak: number;
  thisWeekCount: number;
  weekDays: { label: string; iso: string; active: boolean; isToday: boolean }[];
} {
  const dateSet = new Set(entries.map((e) => e.date).filter(Boolean));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const toISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayStr = toISO(today);

  // Streak ending today or yesterday
  let streak = 0;
  const cursor = new Date(today);
  if (!dateSet.has(toISO(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dateSet.has(toISO(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Monday → Sunday for current week
  const dow = (today.getDay() + 6) % 7; // Mon=0..Sun=6
  const monday = new Date(today);
  monday.setDate(today.getDate() - dow);
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const weekDays = labels.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const iso = toISO(d);
    return { label, iso, active: dateSet.has(iso), isToday: iso === todayStr };
  });
  const thisWeekCount = entries.filter((e) => e.date >= weekDays[0].iso && e.date <= weekDays[6].iso).length;
  return { streak, thisWeekCount, weekDays };
}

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
    monthYear: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
  };
}

function getOutcomeLabel(entry: JournalEntry): { label: string; tone: 'win' | 'loss' | 'neutral' } {
  if (entry.entryType !== 'trade') {
    const map: Record<EntryType, string> = {
      trade: 'Trade',
      reflection: 'Reflection',
      voice: 'Voice Journal',
      note: 'Note',
    };
    return { label: map[entry.entryType], tone: 'neutral' };
  }
  if (entry.outcome === 'Win') return { label: 'Profit', tone: 'win' };
  if (entry.outcome === 'Loss') return { label: 'Loss', tone: 'loss' };
  if (entry.outcome === 'Breakeven') return { label: 'Breakeven', tone: 'neutral' };
  if (entry.outcome === 'No Trade') return { label: 'No Trade', tone: 'neutral' };
  return { label: 'Open', tone: 'neutral' };
}

interface BookCoverPalette {
  id: string;
  label: string;
  bgFrom: string;
  bgTo: string;
  swatch: string;
  accent: string;
}

const BOOK_COVERS: BookCoverPalette[] = [
  { id: 'forest', label: 'Forest', bgFrom: '#1b503b', bgTo: '#113325', swatch: '#1e6b4c', accent: '#6ee7b7' },
  { id: 'navy', label: 'Midnight Navy', bgFrom: '#1e3a5f', bgTo: '#12243b', swatch: '#254e82', accent: '#93c5fd' },
  { id: 'burgundy', label: 'Burgundy', bgFrom: '#5b2333', bgTo: '#38131d', swatch: '#7c2d42', accent: '#fda4af' },
  { id: 'teal', label: 'Deep Teal', bgFrom: '#184e57', bgTo: '#0f3036', swatch: '#1f6e7a', accent: '#67e8f9' },
  { id: 'indigo', label: 'Slate Indigo', bgFrom: '#363062', bgTo: '#211d3d', swatch: '#4a428a', accent: '#c4b5fd' },
  { id: 'espresso', label: 'Espresso', bgFrom: '#4e3626', bgTo: '#2f2016', swatch: '#6e4a33', accent: '#f3d5b5' },
  { id: 'plum', label: 'Plum', bgFrom: '#4c2c52', bgTo: '#2d1931', swatch: '#6a3d73', accent: '#e9d5ff' },
  { id: 'terracotta', label: 'Rust Clay', bgFrom: '#6b3328', bgTo: '#421e17', swatch: '#944332', accent: '#fdba74' },
  { id: 'sage', label: 'Moss Sage', bgFrom: '#2f4b3e', bgTo: '#1d3027', swatch: '#406a56', accent: '#a7f3d0' },
  { id: 'slate', label: 'Graphite', bgFrom: '#2e3642', bgTo: '#1b2028', swatch: '#414d5e', accent: '#cbd5e1' },
];

function getBookCover(entryId: string, overrides: Record<string, string>, cloudColor?: string): BookCoverPalette {
  const chosenId = cloudColor || overrides[entryId];
  if (chosenId) {
    const match = BOOK_COVERS.find((c) => c.id === chosenId);
    if (match) return match;
  }
  let hash = 2166136261;
  for (let i = 0; i < entryId.length; i++) {
    hash ^= entryId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return BOOK_COVERS[Math.abs(hash) % BOOK_COVERS.length];
}

function computeChapterStates(entry: JournalEntry): Record<ChapterKey, boolean> {
  return {
    before: Boolean(entry.beforeTrade?.marketBias || entry.beforeTrade?.analysis || entry.beforeTrade?.setupRationale || entry.instrument),
    checklist: Boolean((entry.checklistSnapshot?.items || []).some((i) => i.checked)),
    during: Boolean(entry.duringTrade?.decisions || entry.duringTrade?.adjustments || entry.duringTrade?.urges || entry.duringTrade?.actionReasons),
    after: Boolean(entry.afterTrade?.closeReason || entry.afterTrade?.wentWell || entry.afterTrade?.wentWrong || entry.afterTrade?.lessons || entry.reflection),
    voice: Boolean((entry.voiceNotesMeta || []).length > 0),
    stickies: false,
  };
}

function computeCompletion(entry: JournalEntry): { done: number; total: number; pct: number; chapters: Record<ChapterKey, boolean> } {
  const chapters = computeChapterStates(entry);
  const core = [chapters.before, chapters.checklist, chapters.during, chapters.after];
  const voiceBonus = chapters.voice ? 1 : 0;
  const done = core.filter(Boolean).length + voiceBonus;
  const total = 4 + voiceBonus;
  return { done, total: 5, pct: Math.round((done / 5) * 100), chapters };
}

export function JournalWorkspace({ initialEntryId, onEntryOpened, onOpenChecklists }: JournalWorkspaceProps) {
  const {
    user,
    notebooks,
    sections,
    entries,
    checklists,
    strategies,
    sessions,
    checkIns,
    aiReviews,
    auditLogs,
    preferences,
    syncState,
    pendingSyncIds,
    flushPendingSync,
    createNotebook,
    updateNotebook,
    deleteNotebook,
    createSection,
    updateSection,
    deleteSection,
    createEntry,
    updateEntry,
    deleteEntry,
    saveChecklist,
    saveCheckIn,
    deleteCheckIn,
    saveAiReview,
    deleteAiReview,
    theme,
    loadStarterWorkspace,
  } = useApp();
  const isLightTheme = theme === 'light';

  const currency = preferences?.currency || 'USD';
  const traderName = useMemo(() => {
    const dn = user?.displayName?.trim();
    if (dn) return dn;
    const local = user?.email?.split('@')[0]?.trim();
    if (local) return local;
    return 'Trader';
  }, [user?.displayName, user?.email]);

  // Collapsible OneNote-style notebook sidebar state
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => readJson(SIDEBAR_OPEN_KEY, true));
  const [mobileNbOpen, setMobileNbOpen] = useState(false);
  const [scope, setScope] = useState<ShelfScope>({ kind: 'all' });
  const [recentIds, setRecentIds] = useState<string[]>(() => readJson(RECENT_STORAGE_KEY, []));

  // Shelf & book state
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [bookTab, setBookTab] = useState<BookViewTab>('book');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAccount, setFilterAccount] = useState<'All' | EntryAccountType>('All');
  const [filterType, setFilterType] = useState<'All' | EntryType>('All');
  const [creatingBook, setCreatingBook] = useState(false);
  const [openingBook, setOpeningBook] = useState<OpeningBookData | null>(null);
  const openingBookIdRef = useRef<string | null>(null);
  const [coverOverrides, setCoverOverrides] = useState<Record<string, string>>(() => readJson(COVER_STORAGE_KEY, {}));
  const [coverArtOverrides, setCoverArtOverrides] = useState<Record<string, string>>(() => readJson(COVER_ART_STORAGE_KEY, {}));
  const [quoteOffsets, setQuoteOffsets] = useState<Record<string, number>>(() => readJson(QUOTE_OFFSET_KEY, {}));
  const [noteFont, setNoteFont] = useState<NotebookFontId>(() => readJson(NOTEBOOK_FONT_STORAGE_KEY, 'neat'));
  const [notePaper, setNotePaper] = useState<NotebookPaperId>(() => readJson(NOTEBOOK_PAPER_STORAGE_KEY, 'lined'));
  const [noteFontSize, setNoteFontSize] = useState<NotebookFontSizeId>(() =>
    readJson(NOTEBOOK_FONT_SIZE_STORAGE_KEY, 'md')
  );
  const [notePadSize, setNotePadSize] = useState<NotebookPadSizeId>(() =>
    readJson(NOTEBOOK_PAD_SIZE_STORAGE_KEY, 'standard')
  );
  const chapterRefs = useRef<Partial<Record<ChapterKey, HTMLElement | null>>>({});

  const updateNoteFont = (next: NotebookFontId) => {
    setNoteFont(next);
    writeJson(NOTEBOOK_FONT_STORAGE_KEY, next);
  };
  const updateNotePaper = (next: NotebookPaperId) => {
    setNotePaper(next);
    writeJson(NOTEBOOK_PAPER_STORAGE_KEY, next);
  };
  const updateNoteFontSize = (next: NotebookFontSizeId) => {
    setNoteFontSize(next);
    writeJson(NOTEBOOK_FONT_SIZE_STORAGE_KEY, next);
  };
  const updateNotePadSize = (next: NotebookPadSizeId) => {
    setNotePadSize(next);
    writeJson(NOTEBOOK_PAD_SIZE_STORAGE_KEY, next);
  };

  // Progressive collapsible sections inside the open book
  const [openChapters, setOpenChapters] = useState<Record<ChapterKey, boolean>>({
    before: true,
    checklist: true,
    during: true,
    after: true,
    voice: false,
    stickies: true,
  });
  const [showExtraMetrics, setShowExtraMetrics] = useState(false);
  const [showOrganizeMenu, setShowOrganizeMenu] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [completionBanner, setCompletionBanner] = useState<{ tone: 'green' | 'amber'; text: string } | null>(null);

  const shuffleBookQuote = (entryId: string) => {
    setQuoteOffsets((prev) => {
      const next = { ...prev, [entryId]: (prev[entryId] || 0) + 1 };
      writeJson(QUOTE_OFFSET_KEY, next);
      return next;
    });
  };

  const jumpToChapter = (key: ChapterKey) => {
    setOpenChapters((prev) => ({ ...prev, [key]: true }));
    window.setTimeout(() => {
      chapterRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      writeJson(SIDEBAR_OPEN_KEY, next);
      return next;
    });
  };

  const trackRecent = useCallback((id: string) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 12);
      writeJson(RECENT_STORAGE_KEY, next);
      return next;
    });
  }, []);

  // Combine cloud-synced cover recipes stored in entry.coverColor with local overrides.
  const resolvedCoverOverrides = useMemo(() => {
    const merged: Record<string, string> = {};
    for (const e of entries) {
      if (isCoverRecipe(e.coverColor)) {
        merged[e.id] = e.coverColor!;
      }
    }
    for (const [id, val] of Object.entries(coverArtOverrides)) {
      if (val) merged[id] = val;
    }
    return merged;
  }, [entries, coverArtOverrides]);

  // Guaranteed non-repeating cover assignment for every book on the shelf
  // (existing books without a saved recipe get a salted random-hash cover avoiding all used photos/signatures).
  const shelfCoverMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof getMotivatingCover>> = {};
    const usedPhotos = new Set<string>();
    const usedSigs = new Set<string>();
    const unassigned: JournalEntry[] = [];

    for (const e of entries) {
      const saved = resolvedCoverOverrides[e.id];
      if (saved) {
        const c = getMotivatingCover(e.id, resolvedCoverOverrides);
        map[e.id] = c;
        usedPhotos.add(c.id);
        usedSigs.add(c.signature);
      } else {
        unassigned.push(e);
      }
    }

    for (const e of unassigned) {
      let attempt = 0;
      let chosen = getMotivatingCover(e.id, resolvedCoverOverrides, `${user?.uid || 'anon'}:${attempt}`);
      while (attempt < 60 && (usedPhotos.has(chosen.id) || usedSigs.has(chosen.signature))) {
        attempt++;
        chosen = getMotivatingCover(e.id, resolvedCoverOverrides, `${user?.uid || 'anon'}:${attempt}`);
      }
      if (usedSigs.has(chosen.signature)) {
        attempt = 60;
        while (attempt < 180 && usedSigs.has(chosen.signature)) {
          attempt++;
          chosen = getMotivatingCover(e.id, resolvedCoverOverrides, `${user?.uid || 'anon'}:${attempt}`);
        }
      }
      map[e.id] = chosen;
      usedPhotos.add(chosen.id);
      usedSigs.add(chosen.signature);
    }

    return map;
  }, [entries, resolvedCoverOverrides, user?.uid]);

  const openBookWithAnimation = (book: JournalEntry) => {
    const { day, monthYear, weekday } = parseCoverDate(book.date);
    const status = getOutcomeLabel(book);
    const coverArt = shelfCoverMap[book.id] || getMotivatingCover(book.id, resolvedCoverOverrides, user?.uid);
    const quote = getQuoteForBook(book.id, quoteOffsets[book.id] || 0);
    const net =
      book.entryType === 'trade' && book.realisedPnL !== null && book.realisedPnL !== undefined && book.outcome !== 'Open'
        ? netRealised(book)
        : null;
    openingBookIdRef.current = book.id;
    trackRecent(book.id);
    setMobileNbOpen(false);
    setOpeningBook({
      id: book.id,
      title: book.title,
      day,
      monthYear,
      weekday,
      accountType: book.accountType,
      instrument: book.instrument,
      direction: book.direction,
      statusLabel: status.label,
      statusTone: status.tone,
      netAmount: net,
      currency,
      traderName,
      cover: coverArt,
      coverThemeMode: theme,
      quoteText: quote.text,
      quoteAuthor: quote.author,
    });
  };

  const handleRevealOpeningBook = useCallback(() => {
    const id = openingBookIdRef.current;
    if (id) {
      setSelectedEntryId(id);
      setBookTab('book');
      setCompletionBanner(null);
    }
  }, []);

  const handleFinishOpeningBook = useCallback(() => {
    openingBookIdRef.current = null;
    setOpeningBook(null);
  }, []);

  const setBookCoverArt = (entryId: string, artId: string) => {
    setCoverArtOverrides((prev) => {
      const next = { ...prev, [entryId]: artId };
      writeJson(COVER_ART_STORAGE_KEY, next);
      return next;
    });
    if (draftRef.current?.id === entryId && isCoverRecipe(artId)) {
      patchDraft({ coverColor: artId }, true);
    }
  };

  const setBookCoverColor = (entryId: string, colorId: string) => {
    setCoverOverrides((prev) => {
      const next = { ...prev, [entryId]: colorId };
      writeJson(COVER_STORAGE_KEY, next);
      return next;
    });
    if (draftRef.current?.id === entryId) {
      patchDraft({ coverColor: colorId }, true);
    }
  };

  const toggleFavoriteBook = async (e: React.MouseEvent, book: JournalEntry) => {
    e.stopPropagation();
    const next = !book.isFavorite;
    if (draftRef.current?.id === book.id) {
      patchDraft({ isFavorite: next }, true);
    } else {
      await updateEntry(book.id, { isFavorite: next });
    }
  };

  // Editable draft for the opened book
  const [draft, setDraft] = useState<JournalEntry | null>(null);
  const draftRef = useRef<JournalEntry | null>(null);
  const lastSavedSnapshotRef = useRef<JournalEntry | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const saveTimerRef = useRef<number | null>(null);

  // Live/Demo/Backtest change audit prompt
  const [acctChangeTarget, setAcctChangeTarget] = useState<EntryAccountType | null>(null);
  const [acctChangeReason, setAcctChangeReason] = useState('');

  // Screenshot previews from cloud-synced vault
  const [imgUrls, setImgUrls] = useState<Record<string, string>>({});
  const [dragSlot, setDragSlot] = useState<'before' | 'close' | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<'before' | 'close' | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const beforeImgInputRef = useRef<HTMLInputElement | null>(null);
  const closeImgInputRef = useRef<HTMLInputElement | null>(null);

  // Linked Psychology Check-in inline quick logger
  const [ciPhase, setCiPhase] = useState<CheckInPhase>('after_trade');
  const [ciEmotion, setCiEmotion] = useState('');
  const [ciIntensity, setCiIntensity] = useState(5);
  const [ciStress, setCiStress] = useState(4);
  const [ciReadiness, setCiReadiness] = useState(7);
  const [ciLossAccept, setCiLossAccept] = useState(7);
  const [ciTrigger, setCiTrigger] = useState('');
  const [ciUrge, setCiUrge] = useState('');
  const [ciSaving, setCiSaving] = useState(false);

  // Per-book AI Coach state (strictly separate from writing)
  const [aiConsent, setAiConsent] = useState<boolean>(Boolean(preferences?.aiReviewConsentDefault));
  const [aiIncludeTranscript, setAiIncludeTranscript] = useState<boolean>(Boolean(preferences?.aiAudioConsentDefault));
  const [aiRunning, setAiRunning] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Deep link support from Calendar / Overview
  useEffect(() => {
    if (initialEntryId) {
      const target = entries.find((e) => e.id === initialEntryId);
      if (target) {
        setSelectedEntryId(target.id);
        setBookTab('book');
        trackRecent(target.id);
      }
      onEntryOpened?.();
    }
  }, [initialEntryId, entries, onEntryOpened, trackRecent]);

  // Hydrate draft when opening a book
  useEffect(() => {
    const found = entries.find((e) => e.id === selectedEntryId) ?? null;
    const cloned = found ? structuredClone(found) : null;
    draftRef.current = cloned;
    lastSavedSnapshotRef.current = found ? structuredClone(found) : null;
    setDraft(cloned);
    setDirty(false);
    setAcctChangeTarget(null);
    setAcctChangeReason('');
    setAiError(null);
    setShowOrganizeMenu(false);
    setCompletionBanner(null);
  }, [selectedEntryId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save any in-progress draft locally before closing/refreshing tab so edits survive and auto-sync
  useEffect(() => {
    const onBeforeUnload = () => {
      if (dirty && draftRef.current && user?.uid) {
        const current = draftRef.current;
        const diff = diffJournalEntries(lastSavedSnapshotRef.current, current);
        if (Object.keys(diff).length === 0) return;
        upsertPendingJournalOp(user.uid, {
          id: current.id,
          kind: 'update',
          snapshot: current,
          patch: diff as Record<string, unknown>,
        });
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty, user?.uid]);

  // Load image attachment blobs from cloud-synced vault
  useEffect(() => {
    let alive = true;
    const metas = draft?.attachmentsMeta ?? [];
    (async () => {
      const updates: Record<string, string> = {};
      for (const m of metas) {
        if (imgUrls[m.id]) continue;
        try {
          const blob = await getMediaBlob(m.vaultKey);
          if (blob && alive) updates[m.id] = URL.createObjectURL(blob);
        } catch {
          // ignore vault error
        }
      }
      if (alive && Object.keys(updates).length > 0) {
        setImgUrls((prev) => ({ ...prev, ...updates }));
      }
    })();
    return () => {
      alive = false;
    };
  }, [draft?.attachmentsMeta]); // eslint-disable-line react-hooks/exhaustive-deps

  const flushSave = async (targetDraft: JournalEntry) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const diff = diffJournalEntries(lastSavedSnapshotRef.current, targetDraft);
    if (Object.keys(diff).length === 0) {
      setDirty(false);
      return;
    }
    lastSavedSnapshotRef.current = structuredClone(targetDraft);
    await updateEntry(targetDraft.id, diff);
    setDirty(false);
  };

  const patchDraft = (patch: Partial<JournalEntry>, immediate = false) => {
    const prev = draftRef.current;
    if (!prev) return;
    const next = { ...prev, ...patch };
    draftRef.current = next;
    setDraft(next);
    setDirty(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    if (immediate) {
      flushSave(next).catch(() => {});
    } else {
      saveTimerRef.current = window.setTimeout(() => {
        flushSave(next).catch(() => {});
      }, 1100);
    }
  };

  const handleBackToShelf = async () => {
    if (dirty && draftRef.current) {
      await flushSave(draftRef.current).catch(() => {});
    }
    setSelectedEntryId(null);
  };

  const handleCompleteEntry = async () => {
    if (!draftRef.current) return;
    await flushSave(draftRef.current);
    recordPetActivity(user?.uid, 'entry', entries.map((e) => e.date).filter(Boolean));
    const d = draftRef.current;
    if (d.outcome === 'Win' && d.ruleAdherence === 'Rule Break') {
      setCompletionBanner({
        tone: 'amber',
        text: 'Entry saved. This trade won financially, though rules were broken — worth revisiting in your next reflection or optional AI review.',
      });
    } else if (d.outcome === 'Loss' && d.ruleAdherence === 'Followed') {
      setCompletionBanner({
        tone: 'green',
        text: 'Entry saved. Disciplined loss logged — you protected your process and respected your plan.',
      });
    } else {
      setCompletionBanner({
        tone: 'green',
        text: 'Entry saved and archived cleanly. Consistency compounds one honest page at a time.',
      });
    }
  };

  const handleCreateBook = async (
    entryType: EntryType = 'trade',
    explicitAccountType?: EntryAccountType,
    explicitNotebookId?: string,
    explicitSectionId?: string
  ) => {
    if (creatingBook) return;
    setCreatingBook(true);
    try {
      let nbId =
        explicitNotebookId ||
        (scope.kind === 'notebook' ? scope.id : scope.kind === 'section' ? scope.notebookId : null) ||
        notebooks[0]?.id;
      if (!nbId) {
        nbId = await createNotebook({
          title: 'Trading Journal',
          category: 'trading',
          defaultAccountType:
            explicitAccountType === 'Live' || explicitAccountType === 'Demo'
              ? explicitAccountType
              : preferences?.defaultAccountType || 'Demo',
        });
      }
      let secId =
        explicitSectionId ||
        (scope.kind === 'section' ? scope.id : null) ||
        sections.find((s) => s.notebookId === nbId)?.id;
      if (!secId) {
        secId = await createSection({
          notebookId: nbId,
          title: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
          groupBy: 'month',
        });
      }
      const nb = notebooks.find((n) => n.id === nbId);
      const defaultAcct: EntryAccountType =
        explicitAccountType ||
        (filterAccount !== 'All' ? filterAccount : nb?.defaultAccountType || preferences?.defaultAccountType || 'Demo');
      const resolvedChecklist = resolvePreEntryChecklist(checklists, {
        defaultChecklistId: preferences?.defaultChecklistId,
      });
      const snapshot: ChecklistSnapshot | undefined =
        entryType === 'trade' && resolvedChecklist
          ? buildSnapshotFromTemplate(resolvedChecklist.template)
          : entryType === 'trade'
            ? {
                templateName: 'Pre-Entry Checklist',
                capturedAt: new Date().toISOString(),
                items: CORE_PRE_ENTRY_ITEMS.map((ci) => ({
                  id: makeId('ci'),
                  label: ci.label,
                  mandatory: ci.mandatory,
                  checked: false,
                  category: ci.category,
                  detail: ci.detail,
                })),
              }
            : undefined;

      const dateStr = todayISO();
      const titleMap: Record<EntryType, string> = {
        trade: `${formatShortDate(dateStr)} — New Trade`,
        reflection: `${formatShortDate(dateStr)} — Reflection`,
        voice: `${formatShortDate(dateStr)} — Voice Journal`,
        note: `${formatShortDate(dateStr)} — Market Note`,
      };

      const existingIds = entries.map((e) => e.id);
      const freshCoverRecipe = pickNextUnusedCoverRecipe(existingIds, resolvedCoverOverrides);

      const newId = await createEntry({
        notebookId: nbId,
        sectionId: secId,
        entryType,
        title: defaultAcct === 'Backtest' ? `${formatShortDate(dateStr)} — Backtest` : titleMap[entryType],
        date: dateStr,
        time: nowTimeHM(),
        accountType: defaultAcct,
        backtestFromDate: defaultAcct === 'Backtest' ? dateStr : undefined,
        direction: entryType === 'trade' ? 'Long' : 'N/A',
        outcome: entryType === 'trade' ? 'Open' : 'N/A',
        checklistSnapshot: snapshot,
        coverColor: freshCoverRecipe,
      });
      if (newId) {
        setBookCoverArt(newId, freshCoverRecipe);
        trackRecent(newId);
        setSelectedEntryId(newId);
        setBookTab('book');
        setMobileNbOpen(false);
        setOpenChapters({
          before: true,
          checklist: entryType === 'trade',
          during: entryType === 'trade',
          after: true,
          voice: entryType === 'voice',
          stickies: true,
        });
        recordPetActivity(user?.uid, 'entry', [...entries.map((e) => e.date).filter(Boolean), dateStr]);
      }
    } finally {
      setCreatingBook(false);
    }
  };

  const handleConfirmAccountChange = async () => {
    if (!draft || !acctChangeTarget) return;
    const prev = draft.accountType;
    const next = acctChangeTarget;
    const reason = acctChangeReason.trim() || 'Account classification updated by trader';
    const nextDraft = { ...draft, accountType: next };
    draftRef.current = nextDraft;
    lastSavedSnapshotRef.current = structuredClone(nextDraft);
    setDraft(nextDraft);
    await updateEntry(
      draft.id,
      { accountType: next },
      { fieldChanged: 'accountType', previousValue: prev, newValue: next, reason }
    );
    setDirty(false);
    setAcctChangeTarget(null);
    setAcctChangeReason('');
  };

  const handleImageFiles = async (fileList: FileList | File[] | null | undefined, slot: 'before' | 'close') => {
    if (!fileList || !draft) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setUploadError('Please drop or select image files (PNG, JPG, WebP, etc.).');
      return;
    }

    setUploadError(null);
    setUploadingSlot(slot);
    try {
      const added: AttachmentMeta[] = [];
      const urlUpdates: Record<string, string> = {};
      for (const file of imageFiles) {
        const id = makeId('img');
        const vaultKey = `${draft.id}_${id}`;
        await saveMediaBlob(vaultKey, file);
        urlUpdates[id] = URL.createObjectURL(file);
        added.push({
          id,
          name: file.name.slice(0, 100),
          mimeType: file.type,
          sizeBytes: file.size,
          addedAt: new Date().toISOString(),
          caption: slot,
          vaultKey,
        });
      }
      setImgUrls((prev) => ({ ...prev, ...urlUpdates }));
      const latest = draftRef.current || draft;
      patchDraft({ attachmentsMeta: [...(latest.attachmentsMeta || []), ...added] }, true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not upload screenshot.');
    } finally {
      setUploadingSlot(null);
      if (slot === 'before' && beforeImgInputRef.current) beforeImgInputRef.current.value = '';
      if (slot === 'close' && closeImgInputRef.current) closeImgInputRef.current.value = '';
    }
  };

  const handleDropSlot = (e: React.DragEvent<HTMLElement>, slot: 'before' | 'close') => {
    e.preventDefault();
    e.stopPropagation();
    setDragSlot(null);
    void handleImageFiles(e.dataTransfer?.files, slot);
  };

  const handleDragOverSlot = (e: React.DragEvent<HTMLElement>, slot: 'before' | 'close') => {
    e.preventDefault();
    e.stopPropagation();
    if (dragSlot !== slot) setDragSlot(slot);
  };

  const handleDragLeaveSlot = (e: React.DragEvent<HTMLElement>, slot: 'before' | 'close') => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && dragSlot === slot) {
      setDragSlot(null);
    }
  };

  const handleDeleteAttachment = async (m: AttachmentMeta) => {
    if (!draft) return;
    await deleteMediaBlob(m.vaultKey).catch(() => {});
    if (imgUrls[m.id]) {
      URL.revokeObjectURL(imgUrls[m.id]);
      setImgUrls((prev) => {
        const copy = { ...prev };
        delete copy[m.id];
        return copy;
      });
    }
    patchDraft({ attachmentsMeta: (draft.attachmentsMeta || []).filter((x) => x.id !== m.id) }, true);
  };

  const handleSaveBookCheckIn = async () => {
    if (!draft || ciSaving) return;
    setCiSaving(true);
    try {
      await saveCheckIn({
        entryId: draft.id,
        date: draft.date,
        time: nowTimeHM(),
        phase: ciPhase,
        emotionLabel: ciEmotion.trim() || 'Not specified',
        emotionIntensity: ciIntensity,
        stress: ciStress,
        readiness: ciReadiness,
        lossAcceptance: ciLossAccept,
        trigger: ciTrigger.trim(),
        urge: ciUrge.trim(),
      });
      setCiEmotion('');
      setCiTrigger('');
      setCiUrge('');
    } finally {
      setCiSaving(false);
    }
  };

  const handleAddTag = () => {
    if (!draft) return;
    const t = tagInput.trim().slice(0, 32);
    if (!t) return;
    const existing = draft.tags || [];
    if (!existing.includes(t)) {
      patchDraft({ tags: [...existing, t] }, true);
    }
    setTagInput('');
  };

  const handleSaveChecklistAsTemplate = async (name: string, items: ChecklistSnapshot['items']) => {
    await saveChecklist({
      name,
      strategyName: draft?.strategyName || '',
      instrument: draft?.instrument || '',
      items: items.map((item, idx) => ({
        id: item.id || makeId('ci'),
        label: item.label,
        mandatory: item.mandatory,
        order: idx,
        ...(item.category ? { category: item.category } : {}),
        ...(item.detail ? { detail: item.detail } : {}),
      })),
    });
  };

  const handleSelectInstrument = (sym: string) => {
    if (!draft) return;
    const nextPatch: Partial<JournalEntry> = { instrument: sym };
    // Auto-polish default "New Trade" title to save typing
    if (draft.title.endsWith('— New Trade')) {
      nextPatch.title = `${formatShortDate(draft.date)} — ${sym} ${draft.direction === 'Short' ? 'Short' : 'Long'}`;
    }
    // If this trade entry has no checked boxes yet, auto-switch to a matching pair/strategy checklist
    const hasChecked = Boolean(draft.checklistSnapshot?.items?.some((i) => i.checked));
    if (draft.entryType === 'trade' && !hasChecked) {
      const matched = resolvePreEntryChecklist(checklists, {
        defaultChecklistId: preferences?.defaultChecklistId,
        strategyName: draft.strategyName,
        instrument: sym,
      });
      if (
        matched &&
        (matched.reason === 'pair_strategy' || matched.reason === 'instrument') &&
        matched.template.id !== draft.checklistSnapshot?.templateId
      ) {
        nextPatch.checklistSnapshot = buildSnapshotFromTemplate(matched.template);
      }
    }
    patchDraft(nextPatch, true);
  };

  const handleSelectDirection = (dir: TradeDirection) => {
    if (!draft) return;
    const nextPatch: Partial<JournalEntry> = { direction: dir };
    if (draft.instrument && draft.title.match(/^.*—\s+[A-Z/]+\s+(Long|Short)$/)) {
      nextPatch.title = `${formatShortDate(draft.date)} — ${draft.instrument} ${dir === 'Short' ? 'Short' : 'Long'}`;
    }
    patchDraft(nextPatch, true);
  };

  const handleRunCoachReview = async () => {
    if (!draft) return;
    setAiError(null);
    if (!aiConsent) {
      setAiError('Please check the consent box before running an AI Coach review on this book.');
      return;
    }
    setAiRunning(true);
    try {
      const transcripts = (draft.voiceNotesMeta || []).map((v) => v.transcript).filter(Boolean) as string[];
      const res = await fetch('/api/ai/review-entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentGranted: true,
          includeTranscript: aiIncludeTranscript,
          transcripts: aiIncludeTranscript ? transcripts : [],
          entry: {
            date: draft.date,
            time: draft.time,
            title: draft.title,
            entryType: draft.entryType,
            accountType: draft.accountType,
            instrument: draft.instrument,
            direction: draft.direction,
            strategyName: draft.strategyName,
            outcome: draft.outcome,
            realisedPnL: draft.realisedPnL,
            riskPercent: draft.riskPercent,
            achievedR: draft.achievedR,
            executionQuality: draft.executionQuality,
            ruleAdherence: draft.ruleAdherence,
            confidence: draft.confidence,
            checklistSnapshot: draft.checklistSnapshot,
            beforeTrade: draft.beforeTrade,
            duringTrade: draft.duringTrade,
            afterTrade: draft.afterTrade,
            reflection: draft.reflection,
          },
          checkIns: entryCheckIns.map((c) => ({
            phase: c.phase,
            emotionLabel: c.emotionLabel,
            emotionIntensity: c.emotionIntensity,
            stress: c.stress,
            readiness: c.readiness,
            lossAcceptance: c.lossAcceptance,
            trigger: c.trigger,
            urge: c.urge,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI Coach review failed.');
      }
      await saveAiReview({
        entryId: draft.id,
        scope: 'entry',
        consentGranted: true,
        includeTranscript: aiIncludeTranscript,
        processVerdict: data.processVerdict,
        summary: data.summary,
        strengths: data.strengths || [],
        challenges: data.challenges || [],
        patternsDetected: data.patternsDetected || [],
        correctiveExercises: data.correctiveExercises || [],
        evidenceRefs: data.evidenceRefs || [],
        model: data.model || 'gemini-helium',
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not complete AI Coach review.');
    } finally {
      setAiRunning(false);
    }
  };

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (scope.kind === 'favorites' && !e.isFavorite) return false;
      if (scope.kind === 'recent' && !recentIds.includes(e.id)) return false;
      if (scope.kind === 'notebook' && e.notebookId !== scope.id) return false;
      if (scope.kind === 'section' && e.sectionId !== scope.id) return false;
      if (filterAccount !== 'All' && e.accountType !== filterAccount) return false;
      if (filterType !== 'All' && e.entryType !== filterType) return false;
      if (!q) return true;
      const hay = [
        e.title,
        e.date,
        e.backtestFromDate,
        e.backtestToDate,
        e.backtestTimeframe,
        e.instrument,
        e.strategyName,
        e.outcome,
        e.reflection,
        e.beforeTrade?.marketBias,
        e.beforeTrade?.tradingSetup,
        e.beforeTrade?.analysis,
        e.beforeTrade?.setupRationale,
        e.duringTrade?.decisions,
        e.afterTrade?.closeReason,
        e.afterTrade?.wentWell,
        e.afterTrade?.wentWrong,
        e.afterTrade?.lessons,
        (e.tags || []).join(' '),
        (e.voiceNotesMeta || []).map((v) => v.transcript || '').join(' '),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    if (scope.kind === 'recent') {
      return list.sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id));
    }
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [entries, scope, recentIds, filterAccount, filterType, searchQuery]);

  const scopeHeading = useMemo(() => {
    if (scope.kind === 'favorites') return 'Favourite books';
    if (scope.kind === 'recent') return 'Recently opened';
    if (scope.kind === 'notebook') return notebooks.find((n) => n.id === scope.id)?.title || 'Notebook';
    if (scope.kind === 'section') return sections.find((s) => s.id === scope.id)?.title || 'Section';
    return `${traderName}'s Journals`;
  }, [scope, notebooks, sections, traderName]);

  const entryAudits = useMemo(() => auditLogs.filter((a) => a.entityId === draft?.id), [auditLogs, draft?.id]);
  const entryCheckIns = useMemo(() => checkIns.filter((c) => c.entryId === draft?.id), [checkIns, draft?.id]);
  const entryReviews = useMemo(() => aiReviews.filter((r) => r.entryId === draft?.id), [aiReviews, draft?.id]);
  const beforeAttachments = useMemo(() => (draft?.attachmentsMeta || []).filter((a) => a.caption === 'before'), [draft?.attachmentsMeta]);
  const closeAttachments = useMemo(() => (draft?.attachmentsMeta || []).filter((a) => a.caption !== 'before'), [draft?.attachmentsMeta]);
  const journalLightboxItems = useMemo<LightboxItem[]>(() => {
    const ordered = [
      ...beforeAttachments.map((meta) => ({ meta, label: 'Before Entry' })),
      ...closeAttachments.map((meta) => ({ meta, label: 'Final Close' })),
    ];
    return ordered
      .filter((item) => Boolean(imgUrls[item.meta.id]))
      .map((item) => ({ url: imgUrls[item.meta.id], meta: item.meta, label: item.label }));
  }, [beforeAttachments, closeAttachments, imgUrls]);

  useEffect(() => {
    setLightboxIndex(null);
  }, [draft?.id]);

  const shelfStats = useMemo(() => {
    const trades = entries.filter((e) => e.entryType === 'trade');
    const followed = trades.filter((t) => t.ruleAdherence === 'Followed').length;
    const rated = trades.filter((t) => t.ruleAdherence && t.ruleAdherence !== 'Unrated').length;
    const favs = entries.filter((e) => e.isFavorite).length;
    const rhythm = computeStreakAndWeek(entries);
    return {
      total: entries.length,
      favs,
      adherencePct: rated > 0 ? Math.round((followed / rated) * 100) : null,
      ...rhythm,
    };
  }, [entries]);

  const dailyQuote = useMemo(() => getDailyQuote(todayISO()), []);

  const notebookSidebarProps = {
    notebooks,
    sections,
    entries,
    recentIds,
    selectedEntryId,
    scope,
    searchQuery,
    onSearchChange: setSearchQuery,
    onSelectScope: (next: ShelfScope) => {
      setScope(next);
      setSelectedEntryId(null);
      setMobileNbOpen(false);
    },
    onOpenPage: (pg: JournalEntry) => openBookWithAnimation(pg),
    onCreateNotebook: async (title: string, category: NotebookCategory) => {
      await createNotebook({ title, category, defaultAccountType: preferences?.defaultAccountType || 'Demo' });
    },
    onUpdateNotebook: updateNotebook,
    onDeleteNotebook: deleteNotebook,
    onCreateSection: async (notebookId: string, title: string) => {
      await createSection({ notebookId, title, groupBy: 'custom' });
    },
    onUpdateSection: updateSection,
    onDeleteSection: deleteSection,
    onCreatePageInSection: async (notebookId: string, sectionId: string) => {
      await handleCreateBook('trade', undefined, notebookId, sectionId);
    },
  };

  const renderChapterHeader = (key: ChapterKey, num: string, title: string, hint: string, meta?: string) => {
    const isOpen = openChapters[key];
    return (
      <button
        type="button"
        onClick={() => setOpenChapters((prev) => ({ ...prev, [key]: !prev[key] }))}
        className="w-full flex flex-wrap items-center justify-between gap-2 pb-3 border-b mp-border-subtle text-left cursor-pointer group"
      >
        <div className="flex items-center gap-2.5">
          {isOpen ? (
            <ChevronDown className="w-4 h-4 mp-green shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 mp-faint group-hover:mp-text shrink-0" />
          )}
          <div>
            <p className="text-xs font-mono mp-green">{num}</p>
            <h2 className="text-lg md:text-xl font-semibold mt-0.5 mp-text">{title}</h2>
          </div>
        </div>
        <span className="text-xs mp-faint">{meta || hint}</span>
      </button>
    );
  };

  const renderDropzone = (slot: 'before' | 'close', attachments: AttachmentMeta[], inputRef: React.RefObject<HTMLInputElement | null>, label: string, emptyHint: string) => (
    <div className="space-y-3 pt-1">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium mp-muted">{label}</span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg mp-surface-2 hover:opacity-85 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Add screenshot</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleImageFiles(e.target.files, slot)}
        />
      </div>

      {uploadError && <p className="text-xs px-3 py-2 rounded-xl mp-red-bg">{uploadError}</p>}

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
        onDragEnter={(e) => handleDragOverSlot(e, slot)}
        onDragOver={(e) => handleDragOverSlot(e, slot)}
        onDragLeave={(e) => handleDragLeaveSlot(e, slot)}
        onDrop={(e) => handleDropSlot(e, slot)}
        className={`w-full rounded-2xl border border-dashed transition-all cursor-pointer flex items-center justify-center gap-3 ${
          attachments.length === 0 ? 'py-7 px-6 flex-col' : 'py-3 px-4'
        } ${dragSlot === slot ? 'mp-green-border scale-[1.004]' : 'mp-border hover:mp-green-border'}`}
        style={{ backgroundColor: dragSlot === slot ? 'var(--mp-green-soft)' : 'var(--mp-surface)' }}
      >
        <ImageIcon className={`shrink-0 ${attachments.length === 0 ? 'w-5 h-5' : 'w-4 h-4'} ${dragSlot === slot ? 'mp-green' : 'mp-muted'}`} />
        <div className={attachments.length === 0 ? 'text-center space-y-0.5' : 'text-xs'}>
          <p className={`text-xs font-medium ${dragSlot === slot ? 'mp-green' : 'mp-text'}`}>
            {uploadingSlot === slot
              ? 'Uploading screenshot…'
              : dragSlot === slot
                ? 'Drop screenshot to attach'
                : attachments.length === 0
                  ? `Drag and drop ${slot === 'before' ? 'chart' : 'close'} screenshot here`
                  : 'Drop more screenshots or click to browse'}
          </p>
          {attachments.length === 0 && <p className="text-[11px] mp-faint">{emptyHint}</p>}
        </div>
      </div>

      {attachments.length > 0 && (
        <div
          className="relative left-1/2 -translate-x-1/2 space-y-5 pt-2"
          style={{ width: '100cqw' }}
        >
          {attachments.map((att) => {
            const url = imgUrls[att.id];
            const globalIndex = journalLightboxItems.findIndex((item) => item.meta.id === att.id);
            const openViewer = () => {
              if (url && globalIndex >= 0) setLightboxIndex(globalIndex);
            };
            return (
              <div
                key={att.id}
                className="group mp-surface border-y mp-border overflow-hidden mp-shadow-sm"
              >
                {url ? (
                  <button
                    type="button"
                    onClick={openViewer}
                    className="relative w-full block bg-black/5 dark:bg-black/40 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    title="Click to open full-screen view"
                  >
                    <img
                      src={url}
                      alt={att.name}
                      className="w-full h-auto max-h-[82vh] object-contain block mx-auto"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-medium border border-white/15 backdrop-blur-sm opacity-90 group-hover:opacity-100 transition-opacity shadow-md">
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>Full screen</span>
                    </span>
                  </button>
                ) : (
                  <div className="w-full h-64 mp-surface-2 flex items-center justify-center text-xs mp-faint">
                    Restoring screenshot from cloud…
                  </div>
                )}
                <div className="max-w-4xl mx-auto px-4 md:px-10 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md mp-surface-2 mp-muted text-[11px] font-medium shrink-0">
                      {slot === 'before' ? 'Before Entry' : 'Final Close'}
                    </span>
                    <span className="truncate mp-muted">{att.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {url && (
                      <button
                        type="button"
                        onClick={openViewer}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg mp-surface-2 hover:opacity-85 mp-text cursor-pointer font-medium"
                        aria-label="Open full-screen screenshot view"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Expand</span>
                      </button>
                    )}
                    {url && (
                      <a
                        href={url}
                        download={att.name}
                        className="p-1.5 rounded-lg hover:mp-surface-2 mp-muted"
                        aria-label="Download screenshot"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteAttachment(att)}
                      className="p-1.5 rounded-lg hover:mp-surface-2 mp-red cursor-pointer"
                      aria-label="Remove screenshot"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER SHELL: Collapsible OneNote Notebook Rail + Shelf OR Open Book
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className="h-full flex min-h-0 overflow-hidden">
      {/* Desktop collapsible notebook sidebar */}
      {sidebarOpen && (
        <div className="hidden lg:flex h-full shrink-0">
          <NotebookSidebar {...notebookSidebarProps} onCollapse={toggleSidebar} />
        </div>
      )}

      {/* Mobile slide-out notebook drawer */}
      {mobileNbOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="mp-drawer-enter h-full mp-shadow">
            <NotebookSidebar {...notebookSidebarProps} onCollapse={() => setMobileNbOpen(false)} />
          </div>
          <div className="mp-backdrop-enter flex-1 bg-black/50" onClick={() => setMobileNbOpen(false)} />
        </div>
      )}

      {/* Main Journal Canvas */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {!selectedEntryId || !draft ? (
          // ── VIEW 1: HARDCOVER BOOK SHELF ──────────────────────────────────
          <div className="flex-1 overflow-y-auto mp-chart-bg px-5 md:px-9 py-7">
            <div className="max-w-7xl mx-auto space-y-7">
              {/* Warm, Welcoming Bookshelf Greeting & Daily Signature Quote */}
              <div className="space-y-5 pb-5 border-b mp-border-subtle">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex items-center gap-2.5">
                      {!sidebarOpen && (
                        <button
                          type="button"
                          onClick={toggleSidebar}
                          className="hidden lg:inline-flex p-1.5 rounded-lg mp-surface-2 mp-muted hover:mp-text cursor-pointer"
                          title="Show notebooks"
                          aria-label="Show notebooks"
                        >
                          <PanelLeftOpen className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMobileNbOpen(true)}
                        className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg mp-surface-2 mp-muted hover:mp-text cursor-pointer"
                      >
                        <PanelLeftOpen className="w-3.5 h-3.5" />
                        <span>Notebooks</span>
                      </button>
                      <h1 className="text-2xl md:text-3xl font-semibold mp-text">
                        {scope.kind === 'all' ? `${getGreeting()}, ${traderName}` : scopeHeading}
                      </h1>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <p className="font-signature text-xl md:text-2xl mp-green leading-snug">
                        &ldquo;{dailyQuote.text}&rdquo;
                      </p>
                      <span className="font-hand text-base mp-muted">— {dailyQuote.author}</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3">
                    <StreakPetWidget
                      uid={user?.uid}
                      entryDates={entries.map((e) => e.date).filter(Boolean)}
                      variant="card"
                    />
                    <div className="flex flex-wrap items-center gap-2 justify-end">
                      {entries.length === 0 && (
                        <button
                          type="button"
                          onClick={loadStarterWorkspace}
                          className="px-4 py-2 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer whitespace-nowrap"
                        >
                          Load starter books
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={creatingBook}
                        onClick={() => handleCreateBook('trade', 'Demo')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{creatingBook ? 'Creating…' : 'New Demo'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={creatingBook}
                        onClick={() => handleCreateBook('trade', 'Live')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                      >
                        <Plus className="w-4 h-4" />
                        <span>{creatingBook ? 'Creating…' : 'New Live'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Gentle Weekly Rhythm & Progress Whisper Strip */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs">
                  <p className="mp-muted">
                    <span className="mp-text font-medium tabular-nums">{shelfStats.total}</span>{' '}
                    {shelfStats.total === 1 ? 'book' : 'books'}
                    {shelfStats.streak > 0 && (
                      <>
                        <span className="mx-2 opacity-35">·</span>
                        <span className="mp-green font-medium tabular-nums">{shelfStats.streak}-day writing streak</span>
                      </>
                    )}
                    {shelfStats.thisWeekCount > 0 && (
                      <>
                        <span className="mx-2 opacity-35">·</span>
                        <span className="tabular-nums">{shelfStats.thisWeekCount} logged this week</span>
                      </>
                    )}
                    {shelfStats.adherencePct !== null && (
                      <>
                        <span className="mx-2 opacity-35">·</span>
                        <span className="tabular-nums">{shelfStats.adherencePct}% plan adherence</span>
                      </>
                    )}
                  </p>

                  <div className="flex items-center gap-1.5" aria-label="This week's journaling rhythm">
                    <span className="text-[11px] mp-faint mr-1">This week</span>
                    {shelfStats.weekDays.map((d) => (
                      <div
                        key={d.iso}
                        title={`${d.iso}${d.active ? ' — logged' : ''}`}
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-medium transition-colors ${
                          d.active
                            ? 'text-white font-semibold'
                            : d.isToday
                              ? 'mp-surface border mp-green-border mp-green font-semibold'
                              : 'mp-surface-2 mp-faint'
                        }`}
                        style={d.active ? { backgroundColor: 'var(--mp-green)' } : undefined}
                      >
                        {d.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Search & Filter Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[210px] max-w-md">
                  <Search className="w-4 h-4 mp-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search pairs, dates, notes, transcripts…"
                    className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-transparent mp-surface mp-shadow-sm mp-text"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center p-1 rounded-xl mp-surface-2 text-xs">
                    {(['All', 'Live', 'Demo', 'Backtest'] as const).map((f) => {
                      const count = f === 'All' ? entries.length : entries.filter((e) => e.accountType === f).length;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setFilterAccount(f)}
                          className={`px-3 py-1 rounded-lg font-medium cursor-pointer transition-all whitespace-nowrap tabular-nums ${
                            filterAccount === f
                              ? f === 'Live'
                                ? 'mp-green-bg mp-shadow-sm'
                                : f === 'Backtest'
                                  ? 'bg-sky-500/20 text-sky-300 mp-shadow-sm'
                                  : 'mp-surface mp-text mp-shadow-sm'
                              : 'mp-muted hover:mp-text'
                          }`}
                        >
                          {f} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as 'All' | EntryType)}
                    aria-label="Filter journal type"
                    className="text-xs px-3 py-2 rounded-xl border border-transparent mp-surface mp-shadow-sm mp-text"
                  >
                    <option value="All">All types</option>
                    <option value="trade">Trades</option>
                    <option value="reflection">Reflections</option>
                    <option value="voice">Voice notes</option>
                    <option value="note">Notes</option>
                  </select>
                </div>
              </div>

              {/* Hardcover Book Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-8">
                {/* Create New Book Cover */}
                <div className="relative aspect-[3/4] rounded-2xl border border-dashed mp-green-border mp-surface p-6 flex flex-col items-center justify-center text-center gap-4 mp-shadow-sm">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: 'var(--mp-green-soft)', color: 'var(--mp-green)' }}
                  >
                    <Plus className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-base font-semibold mp-text">Open a fresh book</p>
                    <p className="text-xs mp-muted leading-relaxed max-w-[200px]">
                      Fast pair picker, checklist, voice note, and screenshots inside.
                    </p>
                  </div>
                  <div className="w-full max-w-[200px] space-y-2">
                    <button
                      type="button"
                      disabled={creatingBook}
                      onClick={() => handleCreateBook('trade', 'Live')}
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold mp-shadow-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                    >
                      New Live trade
                    </button>
                    <button
                      type="button"
                      disabled={creatingBook}
                      onClick={() => handleCreateBook('trade', 'Demo')}
                      className="w-full py-2 px-4 rounded-xl text-xs font-semibold mp-surface-2 hover:opacity-85 disabled:opacity-50 cursor-pointer"
                    >
                      New Demo trade
                    </button>
                    <button
                      type="button"
                      disabled={creatingBook}
                      onClick={() => handleCreateBook('trade', 'Backtest')}
                      className="w-full py-2 px-4 rounded-xl text-xs font-semibold border border-sky-500/35 bg-sky-500/12 text-sky-500 dark:text-sky-300 hover:bg-sky-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      New Backtest
                    </button>
                  </div>
                  <p className="text-[11px] font-mono mp-faint">{todayISO()}</p>
                </div>

                {/* Unique Randomized Cinematic Motivational Hardcover Books */}
                {filteredBooks.map((book, idx) => {
                  const { day, monthYear } = parseCoverDate(book.date);
                  const status = getOutcomeLabel(book);
                  const coverArt = shelfCoverMap[book.id] || getMotivatingCover(book.id, resolvedCoverOverrides, user?.uid);
                  const pal = isLightTheme ? coverArt.light : coverArt.dark;
                  const completion = computeCompletion(book);
                  const net =
                    book.entryType === 'trade' && book.realisedPnL !== null && book.realisedPnL !== undefined
                      ? netRealised(book)
                      : null;
                  const voiceCount = (book.voiceNotesMeta || []).length;
                  const shotCount = (book.attachmentsMeta || []).length;

                  return (
                    <div
                      key={book.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => openBookWithAnimation(book)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openBookWithAnimation(book);
                        }
                      }}
                      style={{
                        borderColor: pal.border,
                        '--mp-i': idx + 1,
                      } as CSSProperties}
                      className="mp-stagger mp-book-card group relative aspect-[3/4] rounded-2xl border text-left overflow-hidden mp-shadow cursor-pointer"
                    >
                      <BookCoverFace
                        cover={coverArt}
                        themeMode={theme}
                        compact
                        dateDay={day}
                        dateMonthYear={monthYear}
                        metaLabel={
                          book.accountType === 'Backtest'
                            ? `Backtest · ${book.instrument || book.backtestFromDate || book.date}`
                            : book.instrument || book.accountType
                        }
                        topRight={
                          <button
                            type="button"
                            onClick={(e) => void toggleFavoriteBook(e, book)}
                            aria-label={book.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
                            className={`p-0.5 rounded-md transition-opacity cursor-pointer ${
                              book.isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                            style={{ color: book.isFavorite ? pal.accent : isLightTheme ? pal.inkMuted : '#f9f8f5' }}
                          >
                            <Star className="w-3.5 h-3.5" fill={book.isFavorite ? 'currentColor' : 'none'} />
                          </button>
                        }
                        bottomFooter={
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className="flex items-center gap-1"
                              title={`${completion.done} of 5 chapters filled (${getProgressEncouragement(completion.pct)})`}
                            >
                              {(['before', 'checklist', 'during', 'after', 'voice'] as ChapterKey[]).map((ck) => (
                                <span
                                  key={ck}
                                  className="w-1.5 h-1.5 rounded-full transition-colors"
                                  style={{
                                    backgroundColor: completion.chapters[ck] ? pal.accent : pal.dotEmpty,
                                  }}
                                />
                              ))}
                              <span className="ml-1 text-[10px]">{completion.pct}%</span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate">
                              {net !== null && book.outcome !== 'Open' ? (
                                <span
                                  className="font-semibold"
                                  style={{
                                    color:
                                      net > 0
                                        ? pal.statusWin
                                        : net < 0
                                          ? pal.statusLoss
                                          : undefined,
                                  }}
                                >
                                  {formatMoney(net, currency)}
                                </span>
                              ) : (
                                <span
                                  className="truncate"
                                  style={{
                                    color:
                                      status.tone === 'win'
                                        ? pal.statusWin
                                        : status.tone === 'loss'
                                          ? pal.statusLoss
                                          : undefined,
                                  }}
                                >
                                  {status.label}
                                </span>
                              )}
                              {voiceCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 opacity-80">
                                  <Mic className="w-2.5 h-2.5" />
                                  {voiceCount}
                                </span>
                              )}
                              {shotCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 opacity-80">
                                  <ImageIcon className="w-2.5 h-2.5" />
                                  {shotCount}
                                </span>
                              )}
                            </div>
                          </div>
                        }
                      />
                    </div>
                  );
                })}
              </div>

              {filteredBooks.length === 0 && (
                <div className="p-10 rounded-2xl mp-surface border mp-border text-center space-y-2">
                  <p className="text-sm font-medium mp-text">
                    {scope.kind === 'favorites'
                      ? 'No favourite books yet — click the star on any cover to pin it here.'
                      : scope.kind === 'recent'
                        ? 'Open a book to see your recently visited pages here.'
                        : 'No journal books match this view.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterAccount('All');
                      setFilterType('All');
                      setScope({ kind: 'all' });
                    }}
                    className="text-xs mp-green underline cursor-pointer"
                  >
                    Show all books
                  </button>
                </div>
              )}

              {/* Focused Entry Types */}
              <div className="flex flex-wrap items-center justify-center gap-4 pt-3 pb-4 border-t mp-border-subtle text-xs mp-muted">
                <span>Or start a focused page:</span>
                <button type="button" onClick={() => handleCreateBook('reflection')} className="hover:mp-green underline cursor-pointer">
                  Reflection
                </button>
                <span aria-hidden="true" className="opacity-30">·</span>
                <button type="button" onClick={() => handleCreateBook('voice')} className="hover:mp-green underline cursor-pointer">
                  Voice journal
                </button>
                <span aria-hidden="true" className="opacity-30">·</span>
                <button type="button" onClick={() => handleCreateBook('note')} className="hover:mp-green underline cursor-pointer">
                  Strategy / Market note
                </button>
              </div>
            </div>
          </div>
        ) : (
          // ── VIEW 2: INSIDE THE OPEN JOURNAL BOOK ──────────────────────────
          (() => {
            const { day: bookDay, monthYear: bookMonthYear } = parseCoverDate(draft.date);
            const cover = getBookCover(draft.id, coverOverrides, draft.coverColor);
            const bookQuote = getQuoteForBook(draft.id, quoteOffsets[draft.id] || 0);
            const completion = computeCompletion(draft);
            const netOutcome =
              draft.entryType === 'trade' && draft.realisedPnL !== null && draft.realisedPnL !== undefined
                ? netRealised(draft)
                : null;
            const currentNb = notebooks.find((n) => n.id === draft.notebookId);
            const currentSec = sections.find((s) => s.id === draft.sectionId);

            return (
              <div className="flex-1 flex flex-col min-h-0 mp-doodle-bg">
                {/* Calm Top Bar */}
                <div className="border-b mp-border-subtle mp-surface px-4 md:px-8 py-3 shrink-0 space-y-2.5">
                  <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {!sidebarOpen && (
                        <button
                          type="button"
                          onClick={toggleSidebar}
                          className="hidden lg:inline-flex p-1.5 rounded-lg mp-surface-2 mp-muted hover:mp-text cursor-pointer shrink-0"
                          title="Show notebooks"
                          aria-label="Show notebooks"
                        >
                          <PanelLeftOpen className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMobileNbOpen(true)}
                        className="lg:hidden p-1.5 rounded-lg mp-surface-2 mp-muted hover:mp-text cursor-pointer shrink-0"
                        aria-label="Open notebooks"
                      >
                        <PanelLeftOpen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleBackToShelf}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg mp-surface-2 hover:opacity-85 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Library</span>
                      </button>
                      <input
                        value={draft.title}
                        onChange={(e) => patchDraft({ title: e.target.value })}
                        className="text-base md:text-lg font-semibold bg-transparent border-0 focus:outline-none w-full min-w-0 mp-text"
                        placeholder="Journal title…"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {draft && pendingSyncIds.includes(draft.id) ? (
                        <button
                          type="button"
                          onClick={() => void flushPendingSync()}
                          className="text-[11px] font-mono text-amber-500 hover:underline mr-1 cursor-pointer"
                          title="Changes are safely saved on this device and will sync to the cloud automatically"
                        >
                          Saved locally · Sync
                        </button>
                      ) : syncState === 'error' && draft ? (
                        <button
                          type="button"
                          onClick={() => void flushSave(draftRef.current || draft).catch(() => {})}
                          className="text-[11px] font-mono mp-red hover:underline mr-1 cursor-pointer"
                        >
                          Save failed · Retry
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono mp-faint hidden md:inline mr-1">
                          {syncState === 'saving' ? 'Saving…' : dirty ? 'Unsaved' : 'Saved'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => void toggleFavoriteBook(e, draft)}
                        className={`p-2 rounded-lg hover:mp-surface-2 cursor-pointer transition-colors ${
                          draft.isFavorite ? 'text-amber-400' : 'mp-muted'
                        }`}
                        title={draft.isFavorite ? 'Remove favourite' : 'Mark as favourite'}
                        aria-label={draft.isFavorite ? 'Remove favourite' : 'Mark as favourite'}
                      >
                        <Star className="w-4 h-4" fill={draft.isFavorite ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowShareModal(true)}
                        className="p-2 rounded-lg mp-muted hover:mp-surface-2 hover:mp-green cursor-pointer"
                        title="Share reflection to TradeMind Community (with privacy preview)"
                        aria-label="Share to Community"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOrganizeMenu((v) => !v)}
                        className="p-2 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
                        title="Move to notebook or section"
                        aria-label="Organize page"
                      >
                        <FolderOpen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => flushSave(draft)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg mp-shadow-sm cursor-pointer whitespace-nowrap"
                        style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEntry(draft.id).then(() => setSelectedEntryId(null))}
                        className="p-2 rounded-lg mp-muted hover:mp-surface-2 hover:mp-red cursor-pointer"
                        title="Delete book"
                        aria-label="Delete book"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Move / Organise Bar */}
                  {showOrganizeMenu && (
                    <div className="max-w-5xl mx-auto p-3 rounded-xl mp-surface-2 flex flex-wrap items-center gap-3 text-xs">
                      <span className="mp-muted font-medium">Location:</span>
                      <select
                        value={draft.notebookId}
                        onChange={(e) => {
                          const nbId = e.target.value;
                          const firstSec = sections.find((s) => s.notebookId === nbId)?.id || draft.sectionId;
                          patchDraft({ notebookId: nbId, sectionId: firstSec }, true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg mp-surface mp-text border border-transparent"
                      >
                        {notebooks.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.title}
                          </option>
                        ))}
                      </select>
                      <select
                        value={draft.sectionId}
                        onChange={(e) => patchDraft({ sectionId: e.target.value }, true)}
                        className="px-2.5 py-1.5 rounded-lg mp-surface mp-text border border-transparent"
                      >
                        {sections
                          .filter((s) => s.notebookId === draft.notebookId)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowOrganizeMenu(false)}
                        className="ml-auto p-1 mp-faint hover:mp-text cursor-pointer"
                        aria-label="Close organize panel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Calm View Tabs + Breadcrumb + Progress */}
                  <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-5">
                      <button
                        type="button"
                        onClick={() => setBookTab('book')}
                        className={`pb-1 font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          bookTab === 'book' ? 'mp-green border-[var(--mp-green)]' : 'mp-muted border-transparent hover:mp-text'
                        }`}
                      >
                        Journal page
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookTab('review')}
                        className={`inline-flex items-center gap-1.5 pb-1 font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          bookTab === 'review' ? 'mp-green border-[var(--mp-green)]' : 'mp-muted border-transparent hover:mp-text'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>AI Review{entryReviews.length > 0 ? ` (${entryReviews.length})` : ''}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookTab('history')}
                        className={`inline-flex items-center gap-1.5 pb-1 font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          bookTab === 'history' ? 'mp-green border-[var(--mp-green)]' : 'mp-muted border-transparent hover:mp-text'
                        }`}
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>Audit</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] mp-faint">
                      <span className="hidden md:inline font-hand text-base mp-green">
                        {getProgressEncouragement(completion.pct)}
                      </span>
                      <div className="inline-flex items-center gap-2">
                        <div className="w-20 h-1.5 rounded-full mp-surface-2 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${completion.pct}%`, backgroundColor: 'var(--mp-green)' }}
                          />
                        </div>
                        <span className="font-mono tabular-nums">{completion.pct}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Scrollable Writing Canvas */}
                <div
                  className="flex-1 overflow-y-auto overflow-x-hidden py-7"
                  style={{ containerType: 'inline-size' }}
                >
                  <div className="px-4 md:px-10">
                  <div key={bookTab} className="max-w-4xl mx-auto space-y-9 pb-20 mp-panel-enter">
                    {bookTab === 'book' && (
                      <>
                        {completionBanner && (
                          <div
                            className={`mp-panel-enter p-4 rounded-2xl text-xs leading-relaxed flex items-center justify-between gap-3 ${
                              completionBanner.tone === 'amber' ? 'mp-red-bg' : 'mp-green-bg'
                            }`}
                          >
                            <span className="font-medium">{completionBanner.text}</span>
                            <button
                              type="button"
                              onClick={() => setCompletionBanner(null)}
                              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                              aria-label="Dismiss notice"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}

                        {/* Interactive Chapter Jump Stepper */}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {(
                            [
                              { key: 'before', label: 'Before' },
                              { key: 'checklist', label: 'Checklist' },
                              { key: 'during', label: 'During' },
                              { key: 'after', label: 'After' },
                              { key: 'voice', label: 'Voice' },
                              { key: 'stickies', label: 'Stickies' },
                            ] as { key: ChapterKey; label: string }[]
                          ).map((step, i) => {
                            const done = completion.chapters[step.key];
                            return (
                              <button
                                key={step.key}
                                type="button"
                                onClick={() => jumpToChapter(step.key)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                                  done
                                    ? 'mp-green-bg mp-green-border font-medium'
                                    : 'mp-surface mp-border mp-muted hover:mp-text'
                                }`}
                              >
                                {done ? (
                                  <Check className="w-3 h-3 shrink-0" />
                                ) : (
                                  <span className="font-mono text-[10px] opacity-60">{i + 1}</span>
                                )}
                                <span>{step.label}</span>
                              </button>
                            );
                          })}
                          <span className="hidden sm:inline ml-auto text-[11px] mp-faint truncate max-w-[200px]">
                            {currentNb?.title || 'Journal'} / {currentSec?.title || 'General'}
                          </span>
                        </div>

                        {/* Inside-Journal Signature Quote & Cover Collection Picker */}
                        <section className="mp-surface border mp-border rounded-2xl mp-shadow-sm overflow-visible">
                          {(() => {
                            const activeCover = shelfCoverMap[draft.id] || getMotivatingCover(draft.id, resolvedCoverOverrides, user?.uid);
                            const activePal = isLightTheme ? activeCover.light : activeCover.dark;
                            return (
                              <div
                                className="relative px-5 md:px-7 py-5 rounded-t-2xl overflow-hidden space-y-4 border-b"
                                style={{
                                  backgroundColor: activePal.jacketBg,
                                  color: activePal.ink,
                                  borderColor: activePal.border,
                                }}
                              >
                                {!isLightTheme && (
                                  <>
                                    <img
                                      src={activeCover.imageUrl}
                                      alt=""
                                      aria-hidden="true"
                                      referrerPolicy="no-referrer"
                                      className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-30"
                                      style={{ objectPosition: activeCover.objectPosition }}
                                    />
                                    <div
                                      aria-hidden="true"
                                      className="pointer-events-none absolute inset-0"
                                      style={{ background: 'linear-gradient(105deg, rgba(10,12,16,0.92) 0%, rgba(10,12,16,0.72) 100%)' }}
                                    />
                                  </>
                                )}
                                <div className="relative flex flex-wrap items-start justify-between gap-4">
                                  <div className="space-y-1 flex-1 min-w-[220px]">
                                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                      <span
                                        className="font-cover-display font-semibold uppercase tracking-[0.06em] text-[13px]"
                                        style={{ color: activePal.accent }}
                                      >
                                        {activeCover.headlineLines.join(' ')}
                                      </span>
                                      <span aria-hidden="true" style={{ color: activePal.inkMuted }}>·</span>
                                      <span style={{ color: activePal.inkMuted }}>{activeCover.meaning}</span>
                                    </div>
                                    <p className="font-signature text-xl md:text-2xl leading-snug" style={{ color: activePal.ink }}>
                                      &ldquo;{bookQuote.text}&rdquo;
                                    </p>
                                    <p className="font-hand text-base" style={{ color: activePal.inkMuted }}>
                                      — {bookQuote.author}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => shuffleBookQuote(draft.id)}
                                    style={{
                                      borderColor: activePal.border,
                                      color: activePal.ink,
                                      backgroundColor: isLightTheme ? 'rgba(19,23,34,0.06)' : 'rgba(255,255,255,0.1)',
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] hover:opacity-85 cursor-pointer transition-opacity whitespace-nowrap shrink-0"
                                    title="Shuffle inside quote"
                                  >
                                    <RefreshCw className="w-3 h-3" />
                                    <span>New quote</span>
                                  </button>
                                </div>

                                <div className="relative flex flex-wrap items-center gap-2">
                                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 flex-1 min-w-0" title="Choose a cover from the collection">
                                    {MOTIVATING_COVERS.map((art) => {
                                      const thumbPal = isLightTheme ? art.light : art.dark;
                                      const selected = activeCover.id === art.id;
                                      return (
                                        <button
                                          key={art.id}
                                          type="button"
                                          onClick={() => setBookCoverArt(draft.id, art.id)}
                                          title={`${art.headlineLines.join(' ')} — ${art.meaning}`}
                                          aria-label={`Set book cover to ${art.title}`}
                                          style={{
                                            borderColor: selected ? thumbPal.accent : thumbPal.border,
                                            backgroundColor: thumbPal.jacketBg,
                                          }}
                                          className={`w-7 h-9 shrink-0 rounded-md overflow-hidden border transition-transform cursor-pointer hover:scale-110 ${
                                            selected ? 'ring-2 ring-emerald-500 scale-105' : 'opacity-75 hover:opacity-100'
                                          }`}
                                        >
                                          <img
                                            src={art.imageUrl}
                                            alt={art.title}
                                            referrerPolicy="no-referrer"
                                            className="w-full h-full object-cover"
                                            style={{ objectPosition: art.objectPosition }}
                                          />
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const existingIds = entries.map((e) => e.id);
                                      const nextRecipe = pickNextUnusedCoverRecipe(
                                        existingIds,
                                        resolvedCoverOverrides
                                      );
                                      setBookCoverArt(draft.id, nextRecipe);
                                    }}
                                    style={{
                                      borderColor: activePal.border,
                                      color: activePal.ink,
                                      backgroundColor: isLightTheme ? 'rgba(19,23,34,0.06)' : 'rgba(255,255,255,0.1)',
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] hover:opacity-85 cursor-pointer transition-opacity whitespace-nowrap shrink-0"
                                    title="Generate a brand-new unique cover design"
                                  >
                                    <RefreshCw className="w-3 h-3" />
                                    <span>New cover</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })()}
                          <div className="p-5 md:p-7 space-y-5">
                            {/* Date + Account Toggle + Result */}
                            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b mp-border-subtle">
                              <div className="flex items-end gap-3.5">
                                <span className="font-cover-display text-5xl md:text-6xl font-bold tracking-tight tabular-nums leading-[0.88] mp-text">
                                  {bookDay}
                                </span>
                                <div className="space-y-0.5 pb-0.5">
                                  <p className="text-sm font-mono uppercase tracking-[0.08em] font-semibold mp-muted">{bookMonthYear}</p>
                                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono mp-faint">
                                    <input
                                      type="date"
                                      value={draft.date}
                                      onChange={(e) => patchDraft({ date: e.target.value })}
                                      className="bg-transparent border-b mp-border py-0.5 mp-muted"
                                    />
                                    <input
                                      type="time"
                                      value={draft.time || ''}
                                      onChange={(e) => patchDraft({ time: e.target.value })}
                                      className="bg-transparent border-b mp-border py-0.5 mp-muted"
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                <div className="inline-flex items-center p-1 rounded-xl mp-surface-2">
                                  {(['Live', 'Demo', 'Backtest'] as EntryAccountType[]).map((at) => {
                                    const active = draft.accountType === at;
                                    return (
                                      <button
                                        key={at}
                                        type="button"
                                        onClick={() => {
                                          if (at !== draft.accountType) {
                                            setAcctChangeTarget(at);
                                            setAcctChangeReason('');
                                          }
                                        }}
                                        className={`px-3 py-1 text-xs font-mono font-medium rounded-lg transition-all cursor-pointer ${
                                          active
                                            ? at === 'Live'
                                              ? 'mp-green-bg mp-shadow-sm'
                                              : at === 'Backtest'
                                                ? 'bg-sky-500/20 text-sky-500 dark:text-sky-300 mp-shadow-sm'
                                                : 'mp-surface mp-text mp-shadow-sm'
                                            : 'mp-faint hover:mp-text'
                                        }`}
                                      >
                                        {at}
                                      </button>
                                    );
                                  })}
                                </div>

                                {netOutcome !== null && (
                                  <div className="text-right">
                                    <p
                                      className={`text-xl font-mono font-semibold tabular-nums ${
                                        netOutcome > 0 ? 'mp-green' : netOutcome < 0 ? 'mp-red' : 'mp-text'
                                      }`}
                                    >
                                      {formatMoney(netOutcome, currency)}
                                    </p>
                                    <p className="text-[11px] mp-faint font-mono">Result</p>
                                  </div>
                                )}
                              </div>
                            </div>

                            {acctChangeTarget && (
                              <div className="p-3.5 rounded-xl mp-surface-2 flex flex-wrap items-center gap-3 text-xs">
                                <span className="mp-text">
                                  Switch from <strong>{draft.accountType}</strong> to <strong>{acctChangeTarget}</strong>?
                                </span>
                                <input
                                  value={acctChangeReason}
                                  onChange={(e) => setAcctChangeReason(e.target.value)}
                                  placeholder="Optional reason…"
                                  className="flex-1 min-w-[150px] px-3 py-1.5 rounded-lg border border-transparent mp-surface mp-text"
                                />
                                <button type="button" onClick={() => setAcctChangeTarget(null)} className="px-2 py-1 mp-muted cursor-pointer">
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={handleConfirmAccountChange}
                                  className="px-3 py-1.5 rounded-lg font-medium cursor-pointer"
                                  style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                                >
                                  Confirm
                                </button>
                              </div>
                            )}

                            {draft.accountType === 'Backtest' && (
                              <div className="p-3.5 rounded-xl border border-sky-500/25 bg-sky-500/8 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                <label className="space-y-1">
                                  <span className="font-medium text-sky-600 dark:text-sky-300">Backtest from date</span>
                                  <input
                                    type="date"
                                    value={draft.backtestFromDate || draft.date || ''}
                                    onChange={(e) => patchDraft({ backtestFromDate: e.target.value })}
                                    className="w-full px-3 py-1.5 rounded-lg border border-sky-500/25 mp-surface font-mono tabular-nums mp-text"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="mp-muted">Backtest to date (optional)</span>
                                  <input
                                    type="date"
                                    value={draft.backtestToDate || ''}
                                    onChange={(e) => patchDraft({ backtestToDate: e.target.value })}
                                    className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface font-mono tabular-nums mp-text"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="mp-muted">Timeframe (optional)</span>
                                  <select
                                    value={draft.backtestTimeframe || ''}
                                    onChange={(e) => patchDraft({ backtestTimeframe: e.target.value })}
                                    className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface mp-text"
                                  >
                                    <option value="">Select timeframe…</option>
                                    {['1m', '5m', '15m', '30m', '1H', '4H', 'Daily', 'Weekly'].map((tf) => (
                                      <option key={tf} value={tf}>{tf}</option>
                                    ))}
                                  </select>
                                </label>
                              </div>
                            )}

                            {/* Effortless Primary Trade Row */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                              <div className="space-y-1.5">
                                <span className="mp-muted font-medium">Instrument</span>
                                <InstrumentSelector
                                  value={draft.instrument || ''}
                                  onChange={handleSelectInstrument}
                                />
                              </div>

                              <div className="space-y-1.5">
                                <span className="mp-muted font-medium">Direction</span>
                                <div className="grid grid-cols-2 p-0.5 rounded-xl mp-surface-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectDirection('Long')}
                                    className={`py-1.5 rounded-lg font-medium cursor-pointer transition-all ${
                                      draft.direction === 'Long' ? 'mp-green-bg mp-shadow-sm' : 'mp-muted hover:mp-text'
                                    }`}
                                  >
                                    Buy / Long
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectDirection('Short')}
                                    className={`py-1.5 rounded-lg font-medium cursor-pointer transition-all ${
                                      draft.direction === 'Short' ? 'mp-red-bg mp-shadow-sm' : 'mp-muted hover:mp-text'
                                    }`}
                                  >
                                    Sell / Short
                                  </button>
                                </div>
                              </div>

                              <label className="space-y-1.5">
                                <span className="mp-muted font-medium">Strategy</span>
                                <input
                                  list="mp-book-strategies"
                                  value={draft.strategyName || ''}
                                  onChange={(e) => patchDraft({ strategyName: e.target.value })}
                                  placeholder="Choose or type…"
                                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                                />
                                <datalist id="mp-book-strategies">
                                  {strategies.map((s) => (
                                    <option key={s.id} value={s.name} />
                                  ))}
                                </datalist>
                              </label>
                            </div>

                            {/* Compact Levels Row */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                              <label className="space-y-1">
                                <span className="mp-faint">Entry price</span>
                                <input
                                  value={draft.beforeTrade?.intendedEntry || ''}
                                  onChange={(e) =>
                                    patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), intendedEntry: e.target.value } })
                                  }
                                  placeholder="Price"
                                  className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                                />
                              </label>
                              <label className="space-y-1">
                                <span className="mp-faint">Stop-loss</span>
                                <input
                                  value={draft.beforeTrade?.stopLoss || ''}
                                  onChange={(e) =>
                                    patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), stopLoss: e.target.value } })
                                  }
                                  placeholder="Price"
                                  className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                                />
                              </label>
                              <label className="space-y-1">
                                <span className="mp-faint">Take-profit</span>
                                <input
                                  value={draft.beforeTrade?.takeProfit || ''}
                                  onChange={(e) =>
                                    patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), takeProfit: e.target.value } })
                                  }
                                  placeholder="Price"
                                  className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                                />
                              </label>
                              <label className="space-y-1">
                                <span className="mp-faint">Size / Risk</span>
                                <input
                                  value={draft.beforeTrade?.positionSize || ''}
                                  onChange={(e) =>
                                    patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), positionSize: e.target.value } })
                                  }
                                  placeholder="e.g. 0.5 lots / 1%"
                                  className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 font-mono mp-text"
                                />
                              </label>
                            </div>

                            {/* Optional Expandable Details + Cover Colors */}
                            <div className="pt-3 border-t mp-border-subtle flex flex-wrap items-center justify-between gap-3 text-xs">
                              <button
                                type="button"
                                onClick={() => setShowExtraMetrics((v) => !v)}
                                className="inline-flex items-center gap-1 mp-muted hover:mp-text cursor-pointer"
                              >
                                {showExtraMetrics ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                <span>Optional metrics (Risk %, R:R, Session)</span>
                              </button>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="mp-faint mr-1">Cover</span>
                                {BOOK_COVERS.map((c) => {
                                  const active = cover.id === c.id;
                                  return (
                                    <button
                                      key={c.id}
                                      type="button"
                                      onClick={() => setBookCoverColor(draft.id, c.id)}
                                      title={c.label}
                                      aria-label={`Set cover color to ${c.label}`}
                                      className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                                        active ? 'scale-125 ring-2 ring-offset-2 ring-[var(--mp-text)] ring-offset-[var(--mp-surface)]' : 'opacity-80 hover:opacity-100'
                                      }`}
                                      style={{ background: `linear-gradient(145deg, ${c.bgFrom}, ${c.swatch})` }}
                                    />
                                  );
                                })}
                              </div>
                            </div>

                            {showExtraMetrics && (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                                <label className="space-y-1">
                                  <span className="mp-faint">Risk (%)</span>
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={draft.riskPercent ?? ''}
                                    onChange={(e) =>
                                      patchDraft({ riskPercent: e.target.value === '' ? null : Number(e.target.value) })
                                    }
                                    placeholder="1.0"
                                    className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="mp-faint">Planned R:R</span>
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={draft.plannedRR ?? ''}
                                    onChange={(e) =>
                                      patchDraft({ plannedRR: e.target.value === '' ? null : Number(e.target.value) })
                                    }
                                    placeholder="2.5"
                                    className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="mp-faint">Achieved R</span>
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={draft.achievedR ?? ''}
                                    onChange={(e) =>
                                      patchDraft({ achievedR: e.target.value === '' ? null : Number(e.target.value) })
                                    }
                                    placeholder="2.0"
                                    className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="mp-faint">Session</span>
                                  <select
                                    value={draft.sessionId || ''}
                                    onChange={(e) => patchDraft({ sessionId: e.target.value })}
                                    className="w-full px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 mp-text"
                                  >
                                    <option value="">None</option>
                                    {sessions.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.name}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>
                            )}
                          </div>
                        </section>

                        {/* ── Notebook Font, Size & Paper Style Toolbar ── */}
                        <NotebookStyleBar
                          font={noteFont}
                          paper={notePaper}
                          fontSize={noteFontSize}
                          padSize={notePadSize}
                          onFontChange={updateNoteFont}
                          onPaperChange={updateNotePaper}
                          onFontSizeChange={updateNoteFontSize}
                          onPadSizeChange={updateNotePadSize}
                        />

                        {/* ── 01. Before the Trade ── */}
                        <section ref={(el) => { chapterRefs.current.before = el; }} className="space-y-5 scroll-mt-4">
                          {renderChapterHeader('before', '01', 'Before the Trade', 'Your thesis, setup, and mindset before entering.')}
                          {openChapters.before && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                <div className="space-y-2">
                                  <span className="mp-muted font-medium">Market bias</span>
                                  <input
                                    value={draft.beforeTrade?.marketBias || ''}
                                    onChange={(e) =>
                                      patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), marketBias: e.target.value } })
                                    }
                                    placeholder="e.g. Bullish above prior day low"
                                    className="w-full px-4 py-2.5 rounded-xl border mp-border mp-surface mp-text text-sm"
                                  />
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {BIAS_CHIPS.map((b) => {
                                      const active = (draft.beforeTrade?.marketBias || '').toLowerCase() === b.toLowerCase();
                                      return (
                                        <button
                                          key={b}
                                          type="button"
                                          onClick={() =>
                                            patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), marketBias: b } })
                                          }
                                          className={`px-2.5 py-1 rounded-full text-[11px] transition-colors cursor-pointer ${
                                            active ? 'mp-green-bg font-medium' : 'mp-surface-2 mp-muted hover:mp-text'
                                          }`}
                                        >
                                          {b}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <label className="space-y-2">
                                  <span className="mp-muted font-medium">Trading setup</span>
                                  <input
                                    value={draft.beforeTrade?.tradingSetup || ''}
                                    onChange={(e) =>
                                      patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), tradingSetup: e.target.value } })
                                    }
                                    placeholder="e.g. Liquidity sweep + M15 BOS"
                                    className="w-full px-4 py-2.5 rounded-xl border mp-border mp-surface mp-text text-sm"
                                  />
                                </label>
                              </div>

                              <NotebookPad
                                label="Reason for entering & analysis"
                                hint="your honest thesis"
                                rows={5}
                                value={draft.beforeTrade?.analysis || ''}
                                onChange={(val) =>
                                  patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), analysis: val } })
                                }
                                placeholder="Why is this level worth trading? Record the structure, confluence, and what invalidates your idea…"
                                font={noteFont}
                                paper={notePaper}
                                fontSize={noteFontSize}
                                padSize={notePadSize}
                                showWordCount
                              />

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                <label className="space-y-1.5">
                                  <span className="mp-muted font-medium">Invalidation level</span>
                                  <input
                                    value={draft.beforeTrade?.invalidation || ''}
                                    onChange={(e) =>
                                      patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), invalidation: e.target.value } })
                                    }
                                    placeholder="Where you are proven wrong"
                                    className="w-full px-3.5 py-2 rounded-xl border mp-border mp-surface font-mono mp-text"
                                  />
                                </label>
                                <div className="space-y-1.5">
                                  <span className="mp-muted font-medium">How are you feeling?</span>
                                  <input
                                    value={draft.beforeTrade?.emotionalState || ''}
                                    onChange={(e) =>
                                      patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), emotionalState: e.target.value } })
                                    }
                                    placeholder="Tap a mood below or type…"
                                    className="w-full px-3.5 py-2 rounded-xl border mp-border mp-surface mp-text"
                                  />
                                  <div className="flex flex-wrap gap-1 pt-0.5">
                                    {MOOD_CHIPS.slice(0, 6).map((mood) => {
                                      const active = (draft.beforeTrade?.emotionalState || '').toLowerCase().includes(mood.toLowerCase());
                                      return (
                                        <button
                                          key={mood}
                                          type="button"
                                          onClick={() =>
                                            patchDraft({
                                              beforeTrade: {
                                                ...(draft.beforeTrade || {}),
                                                emotionalState: appendSpark(draft.beforeTrade?.emotionalState || '', mood),
                                              },
                                            })
                                          }
                                          className={`px-2 py-0.5 rounded-full text-[10px] transition-colors cursor-pointer ${
                                            active ? 'mp-green-bg font-medium' : 'mp-surface-2 mp-muted hover:mp-text'
                                          }`}
                                        >
                                          {mood}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <label className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="mp-muted font-medium">Confidence</span>
                                    <span className="font-mono mp-green font-semibold tabular-nums">{draft.confidence ?? 5}/10</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={1}
                                    max={10}
                                    value={draft.confidence ?? 5}
                                    onChange={(e) => patchDraft({ confidence: Number(e.target.value) })}
                                    className="w-full accent-emerald-600 mt-2"
                                  />
                                </label>
                              </div>

                              <label className="block space-y-1.5 text-xs">
                                <span className="mp-muted font-medium">Risk plan</span>
                                <input
                                  value={draft.beforeTrade?.riskPlan || ''}
                                  onChange={(e) =>
                                    patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), riskPlan: e.target.value } })
                                  }
                                  placeholder="e.g. Hard stop-loss set, no widening, accept the defined loss before clicking enter"
                                  className="w-full px-4 py-2.5 rounded-xl border mp-border mp-surface mp-text text-sm"
                                />
                              </label>

                              {renderDropzone('before', beforeAttachments, beforeImgInputRef, 'Before-entry chart screenshot (optional)', 'PNG, JPG, or WebP — synced to your cloud account')}
                            </div>
                          )}
                        </section>

                        {/* ── 02. Pre-Entry Checklist (Inside the Entry!) ── */}
                        <section ref={(el) => { chapterRefs.current.checklist = el; }} className="space-y-4 scroll-mt-4">
                          {renderChapterHeader(
                            'checklist',
                            '02',
                            'Pre-Entry Checklist',
                            'What you need to see before entering — saved as a snapshot for this trade.',
                            `${(draft.checklistSnapshot?.items || []).filter((i) => i.checked).length}/${(draft.checklistSnapshot?.items || []).length} checked`
                          )}
                          {openChapters.checklist && (
                            <BookChecklistEditor
                              snapshot={draft.checklistSnapshot}
                              templates={checklists}
                              defaultChecklistId={preferences?.defaultChecklistId}
                              strategyName={draft.strategyName}
                              instrument={draft.instrument}
                              onChange={(next, immediate) => {
                                const prevChecked = (draft.checklistSnapshot?.items || []).filter((i) => i.checked).length;
                                const nextChecked = (next.items || []).filter((i) => i.checked).length;
                                patchDraft({ checklistSnapshot: next }, immediate);
                                if (nextChecked > prevChecked) {
                                  recordPetActivity(user?.uid, 'checklist', entries.map((e) => e.date).filter(Boolean));
                                }
                              }}
                              onSaveAsTemplate={handleSaveChecklistAsTemplate}
                              onOpenChecklists={onOpenChecklists}
                            />
                          )}
                        </section>

                        {/* ── 03. During the Trade ── */}
                        <section ref={(el) => { chapterRefs.current.during = el; }} className="space-y-4 scroll-mt-4">
                          {renderChapterHeader('during', '03', 'During the Trade', 'Capture real-time decisions, emotions, and urges.')}
                          {openChapters.during && (
                            <div className="space-y-4 text-xs">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <NotebookPad
                                  label="Decisions & adjustments"
                                  rows={4}
                                  value={draft.duringTrade?.decisions || ''}
                                  onChange={(val) =>
                                    patchDraft({ duringTrade: { ...(draft.duringTrade || {}), decisions: val } })
                                  }
                                  placeholder="How did you manage the trade? Partials, trailing stop, holding through pullback…"
                                  font={noteFont}
                                  paper={notePaper}
                                  fontSize={noteFontSize}
                                  padSize={notePadSize}
                                />
                                <NotebookPad
                                  label="Emotional changes & urges"
                                  hint="be raw & honest"
                                  rows={4}
                                  value={draft.duringTrade?.urges || ''}
                                  onChange={(val) =>
                                    patchDraft({ duringTrade: { ...(draft.duringTrade || {}), urges: val } })
                                  }
                                  placeholder="Any urge to exit early, move your stop, or watch every candle?"
                                  font={noteFont}
                                  paper={notePaper}
                                  fontSize={noteFontSize}
                                  padSize={notePadSize}
                                />
                              </div>
                              <NotebookPad
                                label="Reasons for holding or exiting"
                                rows={3}
                                value={draft.duringTrade?.actionReasons || ''}
                                onChange={(val) =>
                                  patchDraft({ duringTrade: { ...(draft.duringTrade || {}), actionReasons: val } })
                                }
                                placeholder="What kept you in the trade—or prompted you to act early?"
                                font={noteFont}
                                paper={notePaper}
                                fontSize={noteFontSize}
                                padSize={notePadSize}
                              />
                            </div>
                          )}
                        </section>

                        {/* ── 04. After the Trade ── */}
                        <section ref={(el) => { chapterRefs.current.after = el; }} className="space-y-5 scroll-mt-4">
                          {renderChapterHeader('after', '04', 'After the Trade', 'Review process honesty separately from the money made or lost.')}
                          {openChapters.after && (
                            <div className="space-y-5">
                              {/* Process Ratings */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                                <label className="space-y-1.5">
                                  <span className="mp-muted font-medium">Execution quality</span>
                                  <select
                                    value={draft.executionQuality || 'Unrated'}
                                    onChange={(e) => patchDraft({ executionQuality: e.target.value as ExecutionQuality })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface mp-text"
                                  >
                                    <option value="Unrated">Unrated</option>
                                    <option value="A">A — Disciplined</option>
                                    <option value="B">B — Solid</option>
                                    <option value="C">C — Compromised</option>
                                    <option value="D">D — Off-plan</option>
                                  </select>
                                </label>

                                <label className="space-y-1.5">
                                  <span className="mp-muted font-medium">Plan followed?</span>
                                  <select
                                    value={draft.afterTrade?.planFollowed || ''}
                                    onChange={(e) =>
                                      patchDraft({
                                        afterTrade: {
                                          ...(draft.afterTrade || {}),
                                          planFollowed: e.target.value as 'Yes' | 'Partially' | 'No' | '',
                                        },
                                      })
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface mp-text"
                                  >
                                    <option value="">Select…</option>
                                    <option value="Yes">Yes — completely</option>
                                    <option value="Partially">Partially</option>
                                    <option value="No">No — deviated</option>
                                  </select>
                                </label>

                                <label className="space-y-1.5">
                                  <span className="mp-muted font-medium">Rules respected</span>
                                  <select
                                    value={draft.ruleAdherence || 'Unrated'}
                                    onChange={(e) => patchDraft({ ruleAdherence: e.target.value as RuleAdherence })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface mp-text"
                                  >
                                    <option value="Unrated">Unrated</option>
                                    <option value="Followed">Followed</option>
                                    <option value="Minor Deviation">Minor Deviation</option>
                                    <option value="Rule Break">Rule Break</option>
                                  </select>
                                </label>
                              </div>

                              {renderDropzone('close', closeAttachments, closeImgInputRef, 'Final close screenshot (optional)', 'Capture the exit mark and final chart context')}

                              {/* Closed Trade Outcome & Realised P&L */}
                              <div className="p-4 rounded-xl mp-surface-2 border mp-border space-y-3 text-xs">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <div>
                                    <p className="font-semibold mp-text">Closed trade result</p>
                                    <p className="text-[11px] mp-faint">Record the final amount made or lost once the position is closed.</p>
                                  </div>
                                  {netOutcome !== null && (
                                    <span
                                      className={`text-base font-mono font-semibold tabular-nums ${
                                        netOutcome > 0 ? 'mp-green' : netOutcome < 0 ? 'mp-red' : 'mp-text'
                                      }`}
                                    >
                                      {formatMoney(netOutcome, currency)}
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                  <label className="space-y-1.5">
                                    <span className="mp-muted font-medium">Profit / Loss ({currency})</span>
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={draft.realisedPnL ?? ''}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        const num = raw === '' ? null : Number(raw);
                                        const patch: Partial<JournalEntry> = { realisedPnL: num };
                                        if (
                                          num !== null &&
                                          Number.isFinite(num) &&
                                          (!draft.outcome || draft.outcome === 'Open' || draft.outcome === 'N/A')
                                        ) {
                                          patch.outcome = num > 0 ? 'Win' : num < 0 ? 'Loss' : 'Breakeven';
                                        }
                                        patchDraft(patch);
                                      }}
                                      placeholder="0.00 (use - for a loss)"
                                      className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface font-mono tabular-nums mp-text"
                                    />
                                  </label>

                                  <label className="space-y-1.5">
                                    <span className="mp-muted font-medium">Result</span>
                                    <select
                                      value={draft.outcome || 'Open'}
                                      onChange={(e) => patchDraft({ outcome: e.target.value as TradeOutcome })}
                                      className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface mp-text"
                                    >
                                      <option value="Open">Open</option>
                                      <option value="Win">Profit (Win)</option>
                                      <option value="Loss">Loss</option>
                                      <option value="Breakeven">Breakeven</option>
                                      <option value="No Trade">No Trade</option>
                                    </select>
                                  </label>
                                </div>
                              </div>

                              {draft.outcome === 'Win' && draft.ruleAdherence === 'Rule Break' && (
                                <div className="p-3.5 rounded-xl mp-red-bg text-xs">
                                  Profitable rule-break: this trade made money, yet rules were broken. Keep financial outcome separate from execution discipline.
                                </div>
                              )}
                              {draft.outcome === 'Loss' && draft.ruleAdherence === 'Followed' && (
                                <div className="p-3.5 rounded-xl mp-green-bg text-xs">
                                  Disciplined loss: you honoured your plan on a valid losing setup. That is real progress.
                                </div>
                              )}

                              <NotebookPad
                                label="Why did you close & emotional reaction"
                                rows={4}
                                value={draft.afterTrade?.closeReason || ''}
                                onChange={(val) =>
                                  patchDraft({ afterTrade: { ...(draft.afterTrade || {}), closeReason: val } })
                                }
                                placeholder="TP hit, SL hit, early close out of fear, or planned invalidation—and how did closing feel?"
                                font={noteFont}
                                paper={notePaper}
                                fontSize={noteFontSize}
                                padSize={notePadSize}
                                showWordCount
                              />

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                <div className="space-y-2">
                                  <NotebookPad
                                    label="What went well"
                                    hint="celebrate process"
                                    rows={4}
                                    value={draft.afterTrade?.wentWell || ''}
                                    onChange={(val) =>
                                      patchDraft({ afterTrade: { ...(draft.afterTrade || {}), wentWell: val } })
                                    }
                                    placeholder="Patience, clean entry, accepting the risk…"
                                    font={noteFont}
                                    paper={notePaper}
                                    fontSize={noteFontSize}
                                    padSize={notePadSize}
                                  />
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {WENT_WELL_SPARKS.map((sp) => (
                                      <button
                                        key={sp}
                                        type="button"
                                        onClick={() =>
                                          patchDraft({
                                            afterTrade: {
                                              ...(draft.afterTrade || {}),
                                              wentWell: appendSpark(draft.afterTrade?.wentWell || '', sp),
                                            },
                                          })
                                        }
                                        className="px-2.5 py-0.5 rounded-full text-[10px] mp-surface-2 mp-muted hover:mp-green-bg hover:mp-green transition-colors cursor-pointer"
                                      >
                                        + {sp}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <NotebookPad
                                    label="What went wrong"
                                    hint="learn without blame"
                                    rows={4}
                                    value={draft.afterTrade?.wentWrong || ''}
                                    onChange={(val) =>
                                      patchDraft({ afterTrade: { ...(draft.afterTrade || {}), wentWrong: val } })
                                    }
                                    placeholder="FOMO, hesitation, late stop adjustment…"
                                    font={noteFont}
                                    paper={notePaper}
                                    fontSize={noteFontSize}
                                    padSize={notePadSize}
                                  />
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {WENT_WRONG_SPARKS.map((sp) => (
                                      <button
                                        key={sp}
                                        type="button"
                                        onClick={() =>
                                          patchDraft({
                                            afterTrade: {
                                              ...(draft.afterTrade || {}),
                                              wentWrong: appendSpark(draft.afterTrade?.wentWrong || '', sp),
                                            },
                                          })
                                        }
                                        className="px-2.5 py-0.5 rounded-full text-[10px] mp-surface-2 mp-muted hover:mp-red-bg hover:mp-red transition-colors cursor-pointer"
                                      >
                                        + {sp}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <NotebookPad
                                  label="Lessons learned"
                                  rows={4}
                                  value={draft.afterTrade?.lessons || ''}
                                  onChange={(val) =>
                                    patchDraft({ afterTrade: { ...(draft.afterTrade || {}), lessons: val } })
                                  }
                                  placeholder="What does this trade teach you about your edge?"
                                  font={noteFont}
                                  paper={notePaper}
                                  fontSize={noteFontSize}
                                  padSize={notePadSize}
                                />
                                <NotebookPad
                                  label="One concrete focus for next trade"
                                  rows={4}
                                  value={draft.afterTrade?.nextAction || ''}
                                  onChange={(val) =>
                                    patchDraft({ afterTrade: { ...(draft.afterTrade || {}), nextAction: val } })
                                  }
                                  placeholder="A simple rule you will apply next time."
                                  font={noteFont}
                                  paper={notePaper}
                                  fontSize={noteFontSize}
                                  padSize={notePadSize}
                                />
                              </div>

                              {/* Free-form Personal Reflection Notebook Writing Pad */}
                              <div className="space-y-2 pt-2">
                                <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                                  <span className="text-[11px] mp-faint">Always kept separate from AI review.</span>
                                </div>
                                <NotebookPad
                                  label="Personal reflection"
                                  hint="your honest words"
                                  rows={7}
                                  value={draft.reflection || ''}
                                  onChange={(val) => patchDraft({ reflection: val })}
                                  placeholder="Write freely in your own words. How did you think, feel, and show up today?"
                                  font={noteFont}
                                  paper={notePaper}
                                  fontSize={noteFontSize}
                                  padSize={notePadSize}
                                  showWordCount
                                  featured
                                />
                              </div>

                              {/* Optional Quick Emotion Check-In Logger */}
                              <div className="mp-surface border mp-border rounded-2xl p-5 space-y-3.5 text-xs">
                                <div className="flex items-center justify-between">
                                  <h3 className="text-sm font-semibold">Emotion check-in ({entryCheckIns.length})</h3>
                                  <span className="mp-faint">Optional quick snapshot</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <select value={ciPhase} onChange={(e) => setCiPhase(e.target.value as CheckInPhase)} className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text">
                                    <option value="before_trading">Before trading</option>
                                    <option value="before_entry">Before entry</option>
                                    <option value="during_trade">During trade</option>
                                    <option value="after_trade">After close</option>
                                  </select>
                                  <input value={ciEmotion} onChange={(e) => setCiEmotion(e.target.value)} placeholder="Emotion (e.g. calm, FOMO)" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
                                  <label className="flex items-center gap-2 px-2">
                                    <span className="mp-faint shrink-0">Intensity {ciIntensity}/10</span>
                                    <input type="range" min={1} max={10} value={ciIntensity} onChange={(e) => setCiIntensity(Number(e.target.value))} className="w-full accent-emerald-600" />
                                  </label>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <label className="flex items-center gap-2">
                                    <span className="mp-faint shrink-0">Stress {ciStress}</span>
                                    <input type="range" min={1} max={10} value={ciStress} onChange={(e) => setCiStress(Number(e.target.value))} className="w-full accent-emerald-600" />
                                  </label>
                                  <label className="flex items-center gap-2">
                                    <span className="mp-faint shrink-0">Ready {ciReadiness}</span>
                                    <input type="range" min={1} max={10} value={ciReadiness} onChange={(e) => setCiReadiness(Number(e.target.value))} className="w-full accent-emerald-600" />
                                  </label>
                                  <label className="flex items-center gap-2">
                                    <span className="mp-faint shrink-0">Loss acc. {ciLossAccept}</span>
                                    <input type="range" min={1} max={10} value={ciLossAccept} onChange={(e) => setCiLossAccept(Number(e.target.value))} className="w-full accent-emerald-600" />
                                  </label>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <input value={ciTrigger} onChange={(e) => setCiTrigger(e.target.value)} placeholder="Trigger (optional)" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
                                  <div className="flex items-center gap-2">
                                    <input value={ciUrge} onChange={(e) => setCiUrge(e.target.value)} placeholder="Urge (optional)" className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
                                    <button
                                      type="button"
                                      disabled={ciSaving}
                                      onClick={handleSaveBookCheckIn}
                                      className="px-3.5 py-2 rounded-xl font-medium mp-surface-2 hover:opacity-85 cursor-pointer disabled:opacity-50"
                                    >
                                      {ciSaving ? 'Saving…' : 'Log'}
                                    </button>
                                  </div>
                                </div>
                                {entryCheckIns.length > 0 && (
                                  <div className="divide-y mp-border-subtle pt-1">
                                    {entryCheckIns.map((ci) => (
                                      <div key={ci.id} className="py-2.5 flex items-start justify-between gap-2">
                                        <p className="mp-muted">
                                          <span className="font-medium mp-text">{ci.emotionLabel || 'Check-in'} · {ci.emotionIntensity}/10</span>
                                          <span className="ml-2 font-mono mp-faint">{ci.phase.replace('_', ' ')}</span>
                                          {ci.trigger ? ` · ${ci.trigger}` : ''}
                                        </p>
                                        <button type="button" onClick={() => deleteCheckIn(ci.id)} className="p-1 mp-faint hover:mp-red cursor-pointer" aria-label="Delete check-in">
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </section>

                        {/* ── 05. Voice Notes ── */}
                        <section ref={(el) => { chapterRefs.current.voice = el; }} className="space-y-4 scroll-mt-4">
                          {renderChapterHeader(
                            'voice',
                            '05',
                            'Voice Notes',
                            'Record thoughts before, during, or after trading.',
                            `${(draft.voiceNotesMeta || []).length} recorded`
                          )}
                          {openChapters.voice && (
                            <VoiceRecorder
                              entryId={draft.id}
                              voiceNotes={draft.voiceNotesMeta || []}
                              onChange={(next) => {
                                patchDraft({ voiceNotesMeta: next }, true);
                                if (next.length > (draft.voiceNotesMeta || []).length) {
                                  recordPetActivity(user?.uid, 'voice', entries.map((e) => e.date).filter(Boolean));
                                }
                              }}
                              defaultAiConsent={Boolean(preferences?.aiAudioConsentDefault)}
                            />
                          )}
                        </section>

                        {/* ── 06. Sticky Notes & Stickers ── */}
                        <section ref={(el) => { chapterRefs.current.stickies = el; }} className="space-y-4 scroll-mt-4">
                          {renderChapterHeader(
                            'stickies',
                            '06',
                            'Sticky Notes & Stickers',
                            'Stick pastel notes, reminders, and mood stamps anywhere on your board.'
                          )}
                          {openChapters.stickies && (
                            <StickyNotesBoard
                              entryId={draft.id}
                              onStickyAdded={() =>
                                recordPetActivity(user?.uid, 'sticky', entries.map((e) => e.date).filter(Boolean))
                              }
                            />
                          )}
                        </section>

                        {/* Tags + Complete Action */}
                        <section className="pt-6 border-t mp-border-subtle flex flex-wrap items-center justify-between gap-4">
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            {(draft.tags || []).map((t) => (
                              <span key={t} className="inline-flex items-center gap-1 mp-muted">
                                <span>#{t}</span>
                                <button
                                  type="button"
                                  onClick={() => patchDraft({ tags: (draft.tags || []).filter((x) => x !== t) }, true)}
                                  className="mp-faint hover:mp-red cursor-pointer"
                                  aria-label={`Remove tag ${t}`}
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                            <input
                              value={tagInput}
                              onChange={(e) => setTagInput(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                              placeholder="Add tag + Enter"
                              className="px-2 py-1 text-xs bg-transparent border-b mp-border mp-text w-28"
                            />
                            <div className="flex flex-wrap items-center gap-1">
                              {TAG_SPARKS.filter((t) => !(draft.tags || []).includes(t)).slice(0, 4).map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => patchDraft({ tags: [...(draft.tags || []), t] }, true)}
                                  className="px-2 py-0.5 rounded-full text-[10px] mp-surface-2 mp-faint hover:mp-green-bg hover:mp-green transition-colors cursor-pointer"
                                >
                                  +#{t}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setBookTab('review')}
                              className="px-4 py-2 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer"
                            >
                              Optional AI Review
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCompleteEntry()}
                              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer"
                              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Complete entry</span>
                            </button>
                          </div>
                        </section>
                      </>
                    )}

                    {/* ── Secondary Tab: Optional AI Review ── */}
                    {bookTab === 'review' && (
                      <section className="space-y-6">
                        <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
                          <div className="space-y-1">
                            <h3 className="text-base font-semibold">Optional AI process review</h3>
                            <p className="text-xs mp-muted leading-relaxed">
                              Completely separate from your own writing. Reviews plan adherence, checklist completion, emotional patterns, and risk discipline based strictly on what you logged.
                            </p>
                          </div>

                          <div className="space-y-2 text-xs pt-2 border-t mp-border-subtle">
                            <label className="flex items-start gap-2.5 cursor-pointer select-none">
                              <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} className="mt-0.5 accent-emerald-600" />
                              <span className="mp-text">I consent to sending this journal book for a private process review.</span>
                            </label>
                            <label className="flex items-start gap-2.5 cursor-pointer select-none">
                              <input type="checkbox" checked={aiIncludeTranscript} onChange={(e) => setAiIncludeTranscript(e.target.checked)} className="mt-0.5 accent-emerald-600" />
                              <span className="mp-muted">Include saved voice note transcripts from this book.</span>
                            </label>
                          </div>

                          {aiError && <div className="p-3 text-xs rounded-xl mp-red-bg">{aiError}</div>}

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={aiRunning || !aiConsent}
                              onClick={handleRunCoachReview}
                              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-50"
                              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{aiRunning ? 'Reviewing…' : 'Run AI Review'}</span>
                            </button>
                          </div>
                        </div>

                        {entryReviews.length === 0 ? (
                          <p className="text-xs mp-faint">No AI reviews saved for this book yet.</p>
                        ) : (
                          <div className="space-y-4">
                            {entryReviews.map((rev) => (
                              <article key={rev.id} className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
                                <div className="flex items-start justify-between gap-3 pb-3 border-b mp-border-subtle">
                                  <div className="space-y-0.5">
                                    <p className="text-sm font-semibold mp-green">{rev.processVerdict || 'Process Review'}</p>
                                    <p className="text-[11px] font-mono mp-faint">
                                      {rev.model} · {typeof rev.createdAt === 'string' ? formatShortDate(rev.createdAt.slice(0, 10)) : 'Saved'}
                                    </p>
                                  </div>
                                  <button type="button" onClick={() => deleteAiReview(rev.id)} className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-surface-2 cursor-pointer" aria-label="Delete review">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <p className="text-sm leading-relaxed mp-text">{rev.summary}</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                  {rev.strengths && rev.strengths.length > 0 && (
                                    <div className="p-4 rounded-xl mp-surface-2 space-y-1.5">
                                      <p className="inline-flex items-center gap-1.5 font-semibold mp-green">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Strengths</span>
                                      </p>
                                      <ul className="list-disc pl-4 space-y-1 mp-text">
                                        {rev.strengths.map((s, i) => (
                                          <li key={i}>{s}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                  {rev.challenges && rev.challenges.length > 0 && (
                                    <div className="p-4 rounded-xl mp-surface-2 space-y-1.5">
                                      <p className="inline-flex items-center gap-1.5 font-semibold mp-red">
                                        <AlertTriangle className="w-3.5 h-3.5" />
                                        <span>Process leaks</span>
                                      </p>
                                      <ul className="list-disc pl-4 space-y-1 mp-text">
                                        {rev.challenges.map((c, i) => (
                                          <li key={i}>{c}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                                {rev.correctiveExercises && rev.correctiveExercises.length > 0 && (
                                  <div className="space-y-1 text-xs">
                                    <p className="font-semibold mp-muted">Next-session drills</p>
                                    <ul className="list-disc pl-4 space-y-1 mp-text">
                                      {rev.correctiveExercises.map((ex, i) => (
                                        <li key={i}>{ex}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </article>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {/* ── Secondary Tab: Audit Trail ── */}
                    {bookTab === 'history' && (
                      <section className="space-y-4">
                        <div>
                          <h3 className="text-base font-semibold">Audit trail</h3>
                          <p className="text-xs mp-muted mt-1">
                            Log of material changes such as Live/Demo classification updates.
                          </p>
                        </div>
                        {entryAudits.length === 0 ? (
                          <p className="text-xs mp-faint">No classification changes recorded for this book.</p>
                        ) : (
                          <div className="mp-surface border mp-border rounded-2xl divide-y mp-border-subtle overflow-hidden mp-shadow-sm">
                            {entryAudits.map((a) => (
                              <div key={a.id} className="px-5 py-3.5 text-xs space-y-1">
                                <p className="font-medium">
                                  {a.fieldChanged || a.action}: <span className="font-mono">{a.previousValue}</span> → <span className="font-mono">{a.newValue}</span>
                                </p>
                                {a.reason && <p className="mp-muted">Reason: {a.reason}</p>}
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>

      {openingBook && (
        <BookOpenOverlay
          book={openingBook}
          onRevealUnderlying={handleRevealOpeningBook}
          onComplete={handleFinishOpeningBook}
        />
      )}

      {lightboxIndex !== null && journalLightboxItems.length > 0 && (
        <ScreenshotLightbox
          items={journalLightboxItems}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}

      {showShareModal && draft && user?.uid && (
        <PublishJournalModal
          entry={draft}
          uid={user.uid}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </div>
  );
}
