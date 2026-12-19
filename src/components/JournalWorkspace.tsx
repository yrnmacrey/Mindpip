import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  Mic,
  Trash2,
  Image as ImageIcon,
  CheckSquare,
  Square,
  Download,
  History,
  MessageSquare,
  BookOpen,
  Save,
  Upload,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type {
  AccountType,
  AttachmentMeta,
  CheckInPhase,
  ChecklistSnapshot,
  EntryType,
  ExecutionQuality,
  JournalEntry,
  RuleAdherence,
  TradeDirection,
  TradeOutcome,
} from '../types/mindpip';
import { formatMoney, nowTimeHM, todayISO, formatShortDate, netRealised } from '../lib/format';
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../lib/mediaVault';
import { makeId } from '../lib/firebase';
import { VoiceRecorder } from './VoiceRecorder';
import { BookOpenOverlay, type OpeningBookData } from './BookOpenOverlay';

type BookViewTab = 'book' | 'review' | 'history';

interface JournalWorkspaceProps {
  initialEntryId?: string | null;
  onEntryOpened?: () => void;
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
      note: 'Notebook',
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

const COVER_STORAGE_KEY = 'mindpip_cover_colors';

function readCoverOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(COVER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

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
  const idx = Math.abs(hash) % BOOK_COVERS.length;
  return BOOK_COVERS[idx];
}

export function JournalWorkspace({ initialEntryId, onEntryOpened }: JournalWorkspaceProps) {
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
    createNotebook,
    createSection,
    createEntry,
    updateEntry,
    deleteEntry,
    saveCheckIn,
    deleteCheckIn,
    saveAiReview,
    deleteAiReview,
    loadStarterWorkspace,
  } = useApp();

  const currency = preferences?.currency || 'USD';
  const traderName = useMemo(() => {
    const dn = user?.displayName?.trim();
    if (dn) return dn;
    const local = user?.email?.split('@')[0]?.trim();
    if (local) return local;
    return 'Trader';
  }, [user?.displayName, user?.email]);

  // Shelf state: null = big book-cover grid; string = open inside that journal book
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [bookTab, setBookTab] = useState<BookViewTab>('book');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAccount, setFilterAccount] = useState<'All' | 'Live' | 'Demo'>('All');
  const [filterType, setFilterType] = useState<'All' | EntryType>('All');
  const [filterNotebookId, setFilterNotebookId] = useState<string>('All');
  const [creatingBook, setCreatingBook] = useState(false);
  const [openingBook, setOpeningBook] = useState<OpeningBookData | null>(null);
  const openingBookIdRef = useRef<string | null>(null);
  const [coverOverrides, setCoverOverrides] = useState<Record<string, string>>(readCoverOverrides);

  const openBookWithAnimation = (book: JournalEntry) => {
    const { day, monthYear, weekday } = parseCoverDate(book.date);
    const status = getOutcomeLabel(book);
    const cover = getBookCover(book.id, coverOverrides, book.coverColor);
    const net =
      book.entryType === 'trade' && book.realisedPnL !== null && book.realisedPnL !== undefined && book.outcome !== 'Open'
        ? netRealised(book)
        : null;
    openingBookIdRef.current = book.id;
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
      bgFrom: cover.bgFrom,
      bgTo: cover.bgTo,
      accent: cover.accent,
    });
  };

  const handleRevealOpeningBook = useCallback(() => {
    const id = openingBookIdRef.current;
    if (id) {
      setSelectedEntryId(id);
      setBookTab('book');
    }
  }, []);

  const handleFinishOpeningBook = useCallback(() => {
    openingBookIdRef.current = null;
    setOpeningBook(null);
  }, []);

  const setBookCoverColor = (entryId: string, colorId: string) => {
    setCoverOverrides((prev) => {
      const next = { ...prev, [entryId]: colorId };
      try {
        localStorage.setItem(COVER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    if (draftRef.current?.id === entryId) {
      patchDraft({ coverColor: colorId }, true);
    }
  };

  // Editable draft for the opened book
  const [draft, setDraft] = useState<JournalEntry | null>(null);
  const draftRef = useRef<JournalEntry | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [newConfirmText, setNewConfirmText] = useState('');
  const [newConfirmMandatory, setNewConfirmMandatory] = useState(true);
  const saveTimerRef = useRef<number | null>(null);

  // Chapter anchor refs for quick jumping inside the book
  const chapterBeforeRef = useRef<HTMLElement | null>(null);
  const chapterEntryRef = useRef<HTMLElement | null>(null);
  const chapterCloseRef = useRef<HTMLElement | null>(null);
  const chapterEmotionRef = useRef<HTMLElement | null>(null);

  // Live/Demo change audit prompt
  const [acctChangeTarget, setAcctChangeTarget] = useState<AccountType | null>(null);
  const [acctChangeReason, setAcctChangeReason] = useState('');

  // Screenshot previews from cloud-synced vault
  const [imgUrls, setImgUrls] = useState<Record<string, string>>({});
  const [dragSlot, setDragSlot] = useState<'before' | 'close' | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<'before' | 'close' | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const beforeImgInputRef = useRef<HTMLInputElement | null>(null);
  const closeImgInputRef = useRef<HTMLInputElement | null>(null);

  // Linked Psychology Check-in inline quick logger inside Chapter 04
  const [ciPhase, setCiPhase] = useState<CheckInPhase>('after_trade');
  const [ciEmotion, setCiEmotion] = useState('');
  const [ciIntensity, setCiIntensity] = useState(5);
  const [ciStress, setCiStress] = useState(4);
  const [ciReadiness, setCiReadiness] = useState(7);
  const [ciLossAccept, setCiLossAccept] = useState(7);
  const [ciTrigger, setCiTrigger] = useState('');
  const [ciUrge, setCiUrge] = useState('');
  const [ciSaving, setCiSaving] = useState(false);

  // On-demand AI Coach review state
  const [coachConsent, setCoachConsent] = useState(false);
  const [coachIncludeTranscript, setCoachIncludeTranscript] = useState(false);
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  // Deep link support from Calendar / Overview
  useEffect(() => {
    if (initialEntryId) {
      const target = entries.find((e) => e.id === initialEntryId);
      if (target) {
        setSelectedEntryId(target.id);
        setBookTab('book');
      }
      onEntryOpened?.();
    }
  }, [initialEntryId, entries, onEntryOpened]);

  // Hydrate draft when opening a book
  useEffect(() => {
    const found = entries.find((e) => e.id === selectedEntryId) ?? null;
    const cloned = found ? structuredClone(found) : null;
    draftRef.current = cloned;
    setDraft(cloned);
    setDirty(false);
    setCoachError(null);
    setCoachConsent(Boolean(preferences?.aiReviewConsentDefault));
    setCoachIncludeTranscript(Boolean(preferences?.aiAudioConsentDefault));
    setAcctChangeTarget(null);
    setAcctChangeReason('');
  }, [selectedEntryId, preferences?.aiReviewConsentDefault, preferences?.aiAudioConsentDefault]); // eslint-disable-line react-hooks/exhaustive-deps

  // Warn before closing tab with unsaved edits
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // Load image attachment blobs from IndexedDB vault for active book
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
    const { id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = targetDraft;
    void _o;
    void _c;
    void _u;
    await updateEntry(id, rest);
    setDirty(false);
  };

  // Safe outside-updater patchDraft so AppProvider state never updates during render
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
      }, 1200);
    }
  };

  const handleBackToShelf = async () => {
    if (dirty && draftRef.current) {
      await flushSave(draftRef.current).catch(() => {});
    }
    setSelectedEntryId(null);
  };

  const handleCreateBook = async (entryType: EntryType = 'trade', explicitAccountType?: AccountType) => {
    if (creatingBook) return;
    setCreatingBook(true);
    try {
      let nbId = (filterNotebookId !== 'All' ? filterNotebookId : null) || notebooks[0]?.id;
      if (!nbId) {
        nbId = await createNotebook({
          title: 'Trading Journal',
          category: 'trading',
          defaultAccountType: explicitAccountType || preferences?.defaultAccountType || 'Demo',
        });
      }
      let secId = sections.find((s) => s.notebookId === nbId)?.id;
      if (!secId) {
        secId = await createSection({
          notebookId: nbId,
          title: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
          groupBy: 'month',
        });
      }
      const nb = notebooks.find((n) => n.id === nbId);
      const defaultAcct: AccountType =
        explicitAccountType ||
        (filterAccount !== 'All' ? filterAccount : nb?.defaultAccountType || preferences?.defaultAccountType || 'Demo');
      const defaultChecklist = checklists[0];
      const snapshot: ChecklistSnapshot | undefined =
        entryType === 'trade' && defaultChecklist
          ? {
              templateId: defaultChecklist.id,
              templateName: defaultChecklist.name,
              capturedAt: new Date().toISOString(),
              items: defaultChecklist.items
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((i) => ({ id: i.id, label: i.label, mandatory: i.mandatory, checked: false })),
            }
          : entryType === 'trade'
            ? {
                templateName: 'Entry Confirmations',
                capturedAt: new Date().toISOString(),
                items: [
                  { id: makeId('ci'), label: 'Higher-timeframe bias & area of interest confirmed', mandatory: true, checked: false },
                  { id: makeId('ci'), label: 'Entry trigger formed cleanly inside plan', mandatory: true, checked: false },
                  { id: makeId('ci'), label: 'Risk sized within guardrail & stop-loss placed', mandatory: true, checked: false },
                ],
              }
            : undefined;

      const dateStr = todayISO();
      const titleMap: Record<EntryType, string> = {
        trade: `${formatShortDate(dateStr)} — New Trade`,
        reflection: `${formatShortDate(dateStr)} — Emotional Reflection`,
        voice: `${formatShortDate(dateStr)} — Voice Journal`,
        note: `${formatShortDate(dateStr)} — Market Note`,
      };

      const newId = await createEntry({
        notebookId: nbId,
        sectionId: secId,
        entryType,
        title: titleMap[entryType],
        date: dateStr,
        time: nowTimeHM(),
        accountType: defaultAcct,
        direction: entryType === 'trade' ? 'Long' : 'N/A',
        outcome: entryType === 'trade' ? 'Open' : 'N/A',
        checklistSnapshot: snapshot,
      });
      if (newId) {
        setSelectedEntryId(newId);
        setBookTab('book');
      }
    } finally {
      setCreatingBook(false);
    }
  };

  const applyChecklistTemplate = (templateId: string) => {
    if (!draft) return;
    const tpl = checklists.find((c) => c.id === templateId);
    if (!tpl) return;
    const snapshot: ChecklistSnapshot = {
      templateId: tpl.id,
      templateName: tpl.name,
      capturedAt: new Date().toISOString(),
      items: tpl.items
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((i) => ({ id: i.id, label: i.label, mandatory: i.mandatory, checked: false })),
    };
    patchDraft({ checklistSnapshot: snapshot }, true);
  };

  const handleAddInlineConfirmation = () => {
    if (!draft || !newConfirmText.trim()) return;
    const existing = draft.checklistSnapshot || {
      templateName: 'Entry Confirmations',
      capturedAt: new Date().toISOString(),
      items: [],
    };
    const nextItem = {
      id: makeId('cfm'),
      label: newConfirmText.trim().slice(0, 180),
      mandatory: newConfirmMandatory,
      checked: false,
    };
    patchDraft(
      {
        checklistSnapshot: {
          ...existing,
          items: [...existing.items, nextItem],
        },
      },
      true
    );
    setNewConfirmText('');
  };

  const handleRemoveConfirmation = (itemId: string) => {
    if (!draft?.checklistSnapshot) return;
    patchDraft(
      {
        checklistSnapshot: {
          ...draft.checklistSnapshot,
          items: draft.checklistSnapshot.items.filter((x) => x.id !== itemId),
        },
      },
      true
    );
  };

  const handleConfirmAccountChange = async () => {
    if (!draft || !acctChangeTarget) return;
    const prev = draft.accountType;
    const next = acctChangeTarget;
    const reason = acctChangeReason.trim() || 'Account classification corrected by trader';
    const nextDraft = { ...draft, accountType: next };
    draftRef.current = nextDraft;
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

  const handleRunAiCoach = async () => {
    if (!draft) return;
    if (!coachConsent) {
      setCoachError('Please confirm explicit consent before sending this book to the AI Coach.');
      return;
    }
    setCoachBusy(true);
    setCoachError(null);
    try {
      const res = await fetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentGranted: true,
          scope: 'entry',
          includeTranscript: coachIncludeTranscript,
          entries: [draft],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoachError(data?.error || 'AI Coach review failed.');
        return;
      }
      await saveAiReview({
        entryId: draft.id,
        scope: 'entry',
        consentGranted: true,
        includeTranscript: coachIncludeTranscript,
        processVerdict: data.processVerdict,
        summary: data.summary,
        strengths: data.strengths || [],
        challenges: data.challenges || [],
        patternsDetected: data.patternsDetected || [],
        correctiveExercises: data.correctiveExercises || [],
        evidenceRefs: data.evidenceRefs || [],
        model: data.model || 'gemini-helium',
      });
    } catch {
      setCoachError('Network error while contacting the AI Coach.');
    } finally {
      setCoachBusy(false);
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

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (filterAccount !== 'All' && e.accountType !== filterAccount) return false;
        if (filterType !== 'All' && e.entryType !== filterType) return false;
        if (filterNotebookId !== 'All' && e.notebookId !== filterNotebookId) return false;
        if (!q) return true;
        const haystack = [
          e.title,
          e.date,
          e.instrument,
          e.strategyName,
          e.outcome,
          e.reflection,
          e.beforeTrade?.marketBias,
          e.beforeTrade?.analysis,
          e.beforeTrade?.setupRationale,
          e.duringTrade?.decisions,
          e.afterTrade?.closeReason,
          e.afterTrade?.lessons,
          (e.tags || []).join(' '),
          (e.voiceNotesMeta || []).map((v) => v.transcript || '').join(' '),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [entries, filterAccount, filterType, filterNotebookId, searchQuery]);

  const entryReviews = useMemo(
    () => aiReviews.filter((r) => r.entryId === draft?.id),
    [aiReviews, draft?.id]
  );

  const entryAudits = useMemo(
    () => auditLogs.filter((a) => a.entityId === draft?.id),
    [auditLogs, draft?.id]
  );

  const entryCheckIns = useMemo(
    () => checkIns.filter((c) => c.entryId === draft?.id),
    [checkIns, draft?.id]
  );

  const checklistStats = useMemo(() => {
    const items = draft?.checklistSnapshot?.items || [];
    const checked = items.filter((i) => i.checked).length;
    const mand = items.filter((i) => i.mandatory);
    const mandChecked = mand.filter((i) => i.checked).length;
    return { total: items.length, checked, mandTotal: mand.length, mandChecked };
  }, [draft?.checklistSnapshot]);

  const beforeAttachments = useMemo(
    () => (draft?.attachmentsMeta || []).filter((a) => a.caption === 'before'),
    [draft?.attachmentsMeta]
  );

  const closeAttachments = useMemo(
    () => (draft?.attachmentsMeta || []).filter((a) => a.caption !== 'before'),
    [draft?.attachmentsMeta]
  );

  const scrollToChapter = (el: HTMLElement | null) => {
    setBookTab('book');
    window.requestAnimationFrame(() => {
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // ══════════════════════════════════════════════════════════════════════════
  // VIEW 1 — BIG BOOK-COVER GRID SHELF
  // ══════════════════════════════════════════════════════════════════════════
  if (!selectedEntryId || !draft) {
    return (
      <div className="h-full overflow-y-auto mp-chart-bg px-6 md:px-10 py-8">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Calm Bookshelf Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b mp-border-subtle">
            <div className="space-y-1">
              <h1 className="text-2xl md:text-3xl font-semibold">{traderName}&apos;s Journals</h1>
              <p className="text-sm mp-muted">
                Open a previous trade book by date or start a new one. <span className="mp-green font-medium">Lock in season begins.</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {entries.length === 0 && (
                <button
                  type="button"
                  onClick={loadStarterWorkspace}
                  className="px-4 py-2 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer whitespace-nowrap"
                >
                  Load starter books
                </button>
              )}
              <button
                type="button"
                disabled={creatingBook}
                onClick={() => handleCreateBook('trade', 'Demo')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-full mp-surface-2 hover:opacity-85 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{creatingBook ? 'Creating…' : 'New Demo'}</span>
              </button>
              <button
                type="button"
                disabled={creatingBook}
                onClick={() => handleCreateBook('trade', 'Live')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-full mp-shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
              >
                <Plus className="w-4 h-4" />
                <span>{creatingBook ? 'Creating…' : 'New Live'}</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 mp-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dates, pairs, notes, transcripts…"
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-full border border-transparent mp-surface mp-shadow-sm mp-text placeholder:opacity-60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center p-1 rounded-full mp-surface-2 text-xs">
                {(['All', 'Live', 'Demo'] as const).map((f) => {
                  const count = f === 'All' ? entries.length : entries.filter((e) => e.accountType === f).length;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilterAccount(f)}
                      className={`px-3.5 py-1 rounded-full font-medium cursor-pointer transition-all whitespace-nowrap tabular-nums ${
                        filterAccount === f
                          ? f === 'Live'
                            ? 'mp-green-bg mp-shadow-sm'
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
                className="text-xs px-3.5 py-2 rounded-full border border-transparent mp-surface mp-shadow-sm mp-text"
              >
                <option value="All">All books</option>
                <option value="trade">Trade books</option>
                <option value="reflection">Reflections</option>
                <option value="voice">Voice journals</option>
                <option value="note">Notes</option>
              </select>

              {notebooks.length > 1 && (
                <select
                  value={filterNotebookId}
                  onChange={(e) => setFilterNotebookId(e.target.value)}
                  aria-label="Filter by collection"
                  className="text-xs px-3.5 py-2 rounded-full border border-transparent mp-surface mp-shadow-sm mp-text"
                >
                  <option value="All">All collections</option>
                  {notebooks.map((nb) => (
                    <option key={nb.id} value={nb.id}>
                      {nb.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Big Book-Cover Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-8">
            {/* First Cover: Add New Live or Demo Journal Book */}
            <div className="relative aspect-[3/4] rounded-2xl border border-dashed mp-green-border mp-surface p-7 flex flex-col items-center justify-center text-center gap-4 mp-shadow-sm">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--mp-green-soft)', color: 'var(--mp-green)' }}
              >
                <Plus className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="text-base font-semibold mp-text">New journal book</p>
                <p className="text-xs mp-muted leading-relaxed max-w-[210px]">
                  Choose whether this trade book belongs to your Live or Demo account.
                </p>
              </div>
              <div className="w-full max-w-[210px] space-y-2 pt-1">
                <button
                  type="button"
                  disabled={creatingBook}
                  onClick={() => handleCreateBook('trade', 'Live')}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold mp-shadow-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
                >
                  New Live book
                </button>
                <button
                  type="button"
                  disabled={creatingBook}
                  onClick={() => handleCreateBook('trade', 'Demo')}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold mp-surface-2 hover:opacity-85 disabled:opacity-50 cursor-pointer"
                >
                  New Demo book
                </button>
              </div>
              <p className="text-xs font-mono mp-faint mt-1">{todayISO()}</p>
            </div>

            {/* Existing Journal Books as Large Colored Hardcover Date Covers */}
            {filteredBooks.map((book, idx) => {
              const { day, monthYear, weekday } = parseCoverDate(book.date);
              const status = getOutcomeLabel(book);
              const cover = getBookCover(book.id, coverOverrides, book.coverColor);
              const net = book.entryType === 'trade' && book.realisedPnL !== null && book.realisedPnL !== undefined
                ? netRealised(book)
                : null;
              const chkItems = book.checklistSnapshot?.items || [];
              const chkDone = chkItems.filter((i) => i.checked).length;
              const voiceCount = (book.voiceNotesMeta || []).length;
              const shotCount = (book.attachmentsMeta || []).length;

              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => openBookWithAnimation(book)}
                  style={{
                    background: `linear-gradient(155deg, ${cover.bgFrom} 0%, ${cover.bgTo} 100%)`,
                    color: '#f5f6f7',
                    '--mp-i': idx + 1,
                  } as CSSProperties}
                  className="mp-stagger mp-book-card group relative aspect-[3/4] rounded-2xl border border-white/10 text-left overflow-hidden flex flex-col justify-between mp-shadow cursor-pointer"
                >
                  {/* Realistic cloth-bound left spine seam */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-black/45 via-black/15 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-4 w-px bg-white/12"
                  />
                  {/* Subtle embossed inner hardcover frame */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-2.5 left-6 rounded-xl border border-white/[0.11]"
                  />
                  {/* Gentle top cloth sheen */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/[0.08] to-transparent"
                  />

                  {/* Cover Header Metadata */}
                  <div className="relative pl-9 pr-6 pt-6 flex items-start justify-between gap-3">
                    <div className="text-xs font-mono text-white/75 truncate">
                      <span
                        className="font-semibold"
                        style={{
                          color: book.accountType === 'Live' ? '#6ee7b7' : 'rgba(245, 246, 247, 0.85)',
                        }}
                      >
                        {book.accountType.toUpperCase()}
                      </span>
                      {book.instrument && (
                        <>
                          <span className="mx-1.5 opacity-45">·</span>
                          <span className="text-white font-medium">{book.instrument}</span>
                        </>
                      )}
                      {book.direction && book.direction !== 'N/A' && (
                        <>
                          <span className="mx-1.5 opacity-45">·</span>
                          <span>{book.direction}</span>
                        </>
                      )}
                    </div>
                    <span
                      className="text-xs font-mono font-medium shrink-0"
                      style={{
                        color:
                          status.tone === 'win'
                            ? '#6ee7b7'
                            : status.tone === 'loss'
                              ? '#fda4af'
                              : 'rgba(245, 246, 247, 0.72)',
                      }}
                    >
                      {status.label}
                    </span>
                  </div>

                  {/* Centerpiece: Big Embossed Cover Date */}
                  <div className="relative pl-9 pr-6 py-4 space-y-2">
                    {weekday && (
                      <p className="text-xs font-mono" style={{ color: cover.accent }}>
                        {weekday}
                      </p>
                    )}
                    <p className="text-6xl xl:text-7xl font-semibold tracking-tight leading-none tabular-nums text-white group-hover:translate-x-0.5 transition-transform duration-200">
                      {day}
                    </p>
                    <p className="text-base font-medium text-white/75">{monthYear}</p>

                    {net !== null && book.outcome !== 'Open' && (
                      <p
                        className="text-lg font-mono font-semibold tabular-nums pt-2"
                        style={{
                          color: net > 0 ? '#6ee7b7' : net < 0 ? '#fda4af' : '#f5f6f7',
                        }}
                      >
                        {formatMoney(net, currency)}
                      </p>
                    )}
                  </div>

                  {/* Cover Footer: Title, Owner Name & quiet chapter summary */}
                  <div className="relative pl-9 pr-6 pb-6 pt-4 border-t border-white/12 space-y-2">
                    <p className="text-sm font-semibold text-white line-clamp-2 leading-snug">
                      {book.title}
                    </p>
                    <p className="text-[11px] font-mono text-white/60 truncate">
                      {traderName}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/65 font-mono tabular-nums pt-0.5">
                      {chkItems.length > 0 && (
                        <span>
                          {chkDone}/{chkItems.length} checks
                        </span>
                      )}
                      {voiceCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Mic className="w-3 h-3" />
                          {voiceCount}
                        </span>
                      )}
                      {shotCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="w-3 h-3" />
                          {shotCount}
                        </span>
                      )}
                      {book.ruleAdherence && book.ruleAdherence !== 'Unrated' && (
                        <span
                          style={{
                            color:
                              book.ruleAdherence === 'Followed'
                                ? '#6ee7b7'
                                : book.ruleAdherence === 'Rule Break'
                                  ? '#fda4af'
                                  : 'rgba(245, 246, 247, 0.78)',
                          }}
                        >
                          {book.ruleAdherence}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {filteredBooks.length === 0 && entries.length > 0 && (
            <div className="p-10 rounded-2xl mp-surface border mp-border text-center space-y-2">
              <p className="text-sm font-medium mp-text">No journal books match your filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterAccount('All');
                  setFilterType('All');
                  setFilterNotebookId('All');
                }}
                className="text-xs mp-green underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          )}

          {/* Subtle quick option to start an emotional reflection or voice book */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2 pb-4 border-t mp-border-subtle text-xs mp-muted">
            <span>Or create a focused book:</span>
            <button
              type="button"
              onClick={() => handleCreateBook('reflection')}
              className="hover:mp-green underline cursor-pointer"
            >
              Emotional reflection
            </button>
            <span aria-hidden="true" className="opacity-30">·</span>
            <button
              type="button"
              onClick={() => handleCreateBook('voice')}
              className="hover:mp-green underline cursor-pointer"
            >
              Voice journal
            </button>
            <span aria-hidden="true" className="opacity-30">·</span>
            <button
              type="button"
              onClick={() => handleCreateBook('note')}
              className="hover:mp-green underline cursor-pointer"
            >
              Market note
            </button>
          </div>
        </div>
        {openingBook && (
          <BookOpenOverlay
            book={openingBook}
            onRevealUnderlying={handleRevealOpeningBook}
            onComplete={handleFinishOpeningBook}
          />
        )}
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VIEW 2 — INSIDE THE OPEN JOURNAL BOOK
  // Sequential Chapters:
  //   01. Before Entry (Why It's an Area of Interest)
  //   02. Entry & Confirmations (Tickable Checklist)
  //   03. Close & Final Screenshot (Why Closed)
  //   04. Emotional Stats, Emotional Journals & Voice Notes
  // ══════════════════════════════════════════════════════════════════════════
  const { day: bookDay, monthYear: bookMonthYear } = parseCoverDate(draft.date);
  const netOutcome = draft.entryType === 'trade' && draft.realisedPnL !== null && draft.realisedPnL !== undefined
    ? netRealised(draft)
    : null;

  return (
    <div className="h-full flex flex-col min-h-0 mp-bg">
      {/* Calm Sticky Book Top Bar */}
      <div className="border-b mp-border-subtle mp-surface px-5 md:px-10 py-3.5 shrink-0 space-y-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleBackToShelf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Library</span>
            </button>
            <input
              value={draft.title}
              onChange={(e) => patchDraft({ title: e.target.value })}
              className="text-base md:text-xl font-semibold bg-transparent border-0 focus:outline-none w-full min-w-0 mp-text"
              placeholder="Book title…"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono mp-faint hidden sm:inline mr-1">
              {syncState === 'saving' ? 'Saving…' : dirty ? 'Unsaved' : syncState === 'saved' ? 'Saved' : 'Synced'}
            </span>
            <button
              type="button"
              onClick={() => flushSave(draft)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full mp-shadow-sm cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => {
                deleteEntry(draft.id).then(() => setSelectedEntryId(null));
              }}
              className="p-2 rounded-full mp-muted hover:mp-surface-2 hover:mp-red cursor-pointer transition-colors"
              title="Delete journal book"
              aria-label="Delete journal book"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Chapter Jump Bar & Secondary Review/Audit Tabs */}
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4 overflow-x-auto pt-1">
          <div className="flex items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => scrollToChapter(chapterBeforeRef.current)}
              className={`pb-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                bookTab === 'book' ? 'mp-green border-[var(--mp-green)]' : 'mp-muted border-transparent hover:mp-text'
              }`}
            >
              01. Before Entry
            </button>
            <button
              type="button"
              onClick={() => scrollToChapter(chapterEntryRef.current)}
              className="pb-1.5 text-xs font-medium mp-muted border-b-2 border-transparent hover:mp-text transition-colors whitespace-nowrap cursor-pointer"
            >
              02. Confirmations ({checklistStats.checked}/{checklistStats.total})
            </button>
            <button
              type="button"
              onClick={() => scrollToChapter(chapterCloseRef.current)}
              className="pb-1.5 text-xs font-medium mp-muted border-b-2 border-transparent hover:mp-text transition-colors whitespace-nowrap cursor-pointer"
            >
              03. Close &amp; Screenshot
            </button>
            <button
              type="button"
              onClick={() => scrollToChapter(chapterEmotionRef.current)}
              className="pb-1.5 text-xs font-medium mp-muted border-b-2 border-transparent hover:mp-text transition-colors whitespace-nowrap cursor-pointer"
            >
              04. Emotions &amp; Voice
            </button>
          </div>

          <div className="flex items-center gap-4 shrink-0 border-l mp-border-subtle pl-4">
            <button
              type="button"
              onClick={() => setBookTab('review')}
              className={`inline-flex items-center gap-1.5 pb-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                bookTab === 'review' ? 'mp-green border-[var(--mp-green)]' : 'mp-muted border-transparent hover:mp-text'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>AI Coach{entryReviews.length > 0 ? ` (${entryReviews.length})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => setBookTab('history')}
              className={`inline-flex items-center gap-1.5 pb-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                bookTab === 'history' ? 'mp-green border-[var(--mp-green)]' : 'mp-muted border-transparent hover:mp-text'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Inside-Book Pages */}
      <div className="flex-1 overflow-y-auto px-5 md:px-10 py-8">
        <div key={bookTab} className="max-w-4xl mx-auto space-y-10 pb-16 mp-panel-enter">
          {bookTab === 'book' && (
            <>
              {/* ── Book Cover Opening Spread: Date, Pair, Account, Profit / Loss ── */}
              <section className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm">
                <div
                  aria-hidden="true"
                  className="h-2 w-full"
                  style={{
                    background: `linear-gradient(90deg, ${getBookCover(draft.id, coverOverrides, draft.coverColor).bgFrom} 0%, ${getBookCover(draft.id, coverOverrides, draft.coverColor).swatch} 100%)`,
                  }}
                />
                <div className="p-6 md:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-6 pb-5 border-b mp-border-subtle">
                  <div className="flex items-baseline gap-4">
                    <span className="text-4xl md:text-5xl font-semibold tracking-tight tabular-nums leading-none mp-text">
                      {bookDay}
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium mp-muted">
                        {bookMonthYear}
                        <span className="mx-1.5 opacity-40">·</span>
                        <span className="mp-text">{traderName}</span>
                      </p>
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
                    {/* Live / Demo auditable toggle */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs mp-muted">Account</span>
                      <div className="inline-flex items-center p-1 rounded-full mp-surface-2">
                        {(['Live', 'Demo'] as AccountType[]).map((at) => {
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
                              className={`px-3.5 py-1 text-xs font-mono font-medium rounded-full transition-all cursor-pointer ${
                                active
                                  ? at === 'Live'
                                    ? 'mp-green-bg mp-shadow-sm'
                                    : 'mp-surface mp-text mp-shadow-sm'
                                  : 'mp-faint hover:mp-text'
                              }`}
                            >
                              {at}
                            </button>
                          );
                        })}
                      </div>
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
                        <p className="text-[11px] mp-faint font-mono">Net realised</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Auditable Live/Demo confirmation bar */}
                {acctChangeTarget && (
                  <div className="p-4 rounded-2xl mp-surface-2 flex flex-wrap items-center gap-3 text-xs">
                    <span className="mp-text">
                      Change classification from <strong>{draft.accountType}</strong> to <strong>{acctChangeTarget}</strong>?
                      This is recorded in the audit trail.
                    </span>
                    <input
                      value={acctChangeReason}
                      onChange={(e) => setAcctChangeReason(e.target.value)}
                      placeholder="Reason for change…"
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-transparent mp-surface mp-text"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAcctChangeTarget(null)}
                        className="px-2.5 py-1 mp-muted cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmAccountChange}
                        className="px-3.5 py-1.5 rounded-full font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                )}

                {/* Core Trade Identity: Pair, Direction, Profit/Loss, Process */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Pair / Instrument</span>
                    <input
                      value={draft.instrument || ''}
                      onChange={(e) => patchDraft({ instrument: e.target.value.toUpperCase() })}
                      placeholder="XAUUSD"
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono uppercase mp-text"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Direction</span>
                    <select
                      value={draft.direction || 'Long'}
                      onChange={(e) => patchDraft({ direction: e.target.value as TradeDirection })}
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                    >
                      <option value="Long">Long</option>
                      <option value="Short">Short</option>
                      <option value="N/A">N/A</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Result</span>
                    <select
                      value={draft.outcome || 'Open'}
                      onChange={(e) => patchDraft({ outcome: e.target.value as TradeOutcome })}
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                    >
                      <option value="Open">Open</option>
                      <option value="Win">Profit (Win)</option>
                      <option value="Loss">Loss</option>
                      <option value="Breakeven">Breakeven</option>
                      <option value="No Trade">No Trade</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Profit / Loss</span>
                    <input
                      type="number"
                      step="0.01"
                      value={draft.realisedPnL ?? ''}
                      onChange={(e) =>
                        patchDraft({ realisedPnL: e.target.value === '' ? null : Number(e.target.value) })
                      }
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Risk (%)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={draft.riskPercent ?? ''}
                      onChange={(e) =>
                        patchDraft({ riskPercent: e.target.value === '' ? null : Number(e.target.value) })
                      }
                      placeholder="1.0"
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Achieved R</span>
                    <input
                      type="number"
                      step="0.1"
                      value={draft.achievedR ?? ''}
                      onChange={(e) =>
                        patchDraft({ achievedR: e.target.value === '' ? null : Number(e.target.value) })
                      }
                      placeholder="2.0"
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Fees / Swaps</span>
                    <input
                      type="number"
                      step="0.01"
                      value={draft.feesSwaps ?? ''}
                      onChange={(e) =>
                        patchDraft({ feesSwaps: e.target.value === '' ? 0 : Number(e.target.value) })
                      }
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono tabular-nums mp-text"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Strategy</span>
                    <input
                      list="mp-book-strategies"
                      value={draft.strategyName || ''}
                      onChange={(e) => patchDraft({ strategyName: e.target.value })}
                      placeholder="Setup name"
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                    />
                    <datalist id="mp-book-strategies">
                      {strategies.map((s) => (
                        <option key={s.id} value={s.name} />
                      ))}
                    </datalist>
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Execution quality</span>
                    <select
                      value={draft.executionQuality || 'Unrated'}
                      onChange={(e) => patchDraft({ executionQuality: e.target.value as ExecutionQuality })}
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                    >
                      <option value="Unrated">Unrated</option>
                      <option value="A">A — Disciplined</option>
                      <option value="B">B — Solid</option>
                      <option value="C">C — Compromised</option>
                      <option value="D">D — Off-plan</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Rule adherence</span>
                    <select
                      value={draft.ruleAdherence || 'Unrated'}
                      onChange={(e) => patchDraft({ ruleAdherence: e.target.value as RuleAdherence })}
                      className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                    >
                      <option value="Unrated">Unrated</option>
                      <option value="Followed">Followed</option>
                      <option value="Minor Deviation">Minor Deviation</option>
                      <option value="Rule Break">Rule Break</option>
                    </select>
                  </label>
                </div>

                {sessions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                    <label className="inline-flex items-center gap-2">
                      <span className="mp-muted">Session:</span>
                      <select
                        value={draft.sessionId || ''}
                        onChange={(e) => patchDraft({ sessionId: e.target.value })}
                        className="px-3 py-1.5 rounded-xl border border-transparent mp-surface-2 mp-text"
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

                {draft.outcome === 'Win' && draft.ruleAdherence === 'Rule Break' && (
                  <div className="p-3.5 rounded-xl mp-red-bg text-xs">
                    This trade closed in profit, yet rules were broken. Keep financial gain separate from execution quality.
                  </div>
                )}
                {draft.outcome === 'Loss' && draft.ruleAdherence === 'Followed' && (
                  <div className="p-3.5 rounded-xl mp-green-bg text-xs">
                    Disciplined execution: You followed your plan on a valid losing trade. Process integrity held.
                  </div>
                )}

                {/* Hardcover color selector for this journal book */}
                <div className="pt-4 border-t mp-border-subtle flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="mp-faint">Book cover color</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {BOOK_COVERS.map((c) => {
                      const active = getBookCover(draft.id, coverOverrides, draft.coverColor).id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setBookCoverColor(draft.id, c.id)}
                          title={c.label}
                          aria-label={`Set cover color to ${c.label}`}
                          className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                            active ? 'scale-115 ring-2 ring-offset-2 ring-[var(--mp-text)] ring-offset-[var(--mp-surface)]' : 'opacity-80 hover:opacity-100 hover:scale-110'
                          }`}
                          style={{ background: `linear-gradient(145deg, ${c.bgFrom}, ${c.swatch})` }}
                        />
                      );
                    })}
                  </div>
                </div>
                </div>
              </section>

              {/* ── CHAPTER 01: Before Entry — Why It's an Area of Interest ── */}
              <section ref={chapterBeforeRef} className="scroll-mt-32 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b mp-border-subtle">
                  <div>
                    <p className="text-xs font-mono mp-green">Chapter 01</p>
                    <h2 className="text-xl font-semibold mt-0.5">Before Entry — Area of Interest</h2>
                  </div>
                  <p className="text-xs mp-faint">Record your thesis before price reaches the level.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted font-medium">Market bias</span>
                    <input
                      value={draft.beforeTrade?.marketBias || ''}
                      onChange={(e) =>
                        patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), marketBias: e.target.value } })
                      }
                      placeholder="e.g. Bullish above London session low"
                      className="w-full px-4 py-2.5 rounded-xl border mp-border mp-surface mp-text text-sm"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted font-medium">Risk plan</span>
                    <input
                      value={draft.beforeTrade?.riskPlan || ''}
                      onChange={(e) =>
                        patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), riskPlan: e.target.value } })
                      }
                      placeholder="e.g. 0.5% risk, hard stop, no moving SL"
                      className="w-full px-4 py-2.5 rounded-xl border mp-border mp-surface mp-text text-sm"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 text-xs">
                  <span className="mp-muted font-medium">Why is this an area of interest?</span>
                  <textarea
                    rows={4}
                    value={draft.beforeTrade?.analysis || ''}
                    onChange={(e) =>
                      patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), analysis: e.target.value } })
                    }
                    placeholder="Describe the higher-timeframe structure, liquidity, supply/demand zone, key level, or confluence that makes this area worth watching…"
                    className="w-full px-4 py-3.5 rounded-2xl border mp-border mp-surface mp-text text-[15px] leading-relaxed"
                  />
                </label>

                <label className="block space-y-1.5 text-xs">
                  <span className="mp-muted font-medium">Expected price behaviour &amp; setup rationale</span>
                  <textarea
                    rows={3}
                    value={draft.beforeTrade?.setupRationale || ''}
                    onChange={(e) =>
                      patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), setupRationale: e.target.value } })
                    }
                    placeholder="What reaction are you waiting for to prove your thesis right?"
                    className="w-full px-4 py-3 rounded-2xl border mp-border mp-surface mp-text text-sm leading-relaxed"
                  />
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Intended entry</span>
                    <input
                      value={draft.beforeTrade?.intendedEntry || ''}
                      onChange={(e) =>
                        patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), intendedEntry: e.target.value } })
                      }
                      placeholder="Price"
                      className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface font-mono tabular-nums mp-text"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Invalidation</span>
                    <input
                      value={draft.beforeTrade?.invalidation || ''}
                      onChange={(e) =>
                        patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), invalidation: e.target.value } })
                      }
                      placeholder="Level"
                      className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface font-mono tabular-nums mp-text"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Stop-loss</span>
                    <input
                      value={draft.beforeTrade?.stopLoss || ''}
                      onChange={(e) =>
                        patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), stopLoss: e.target.value } })
                      }
                      placeholder="Price"
                      className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface font-mono tabular-nums mp-text"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted">Take-profit</span>
                    <input
                      value={draft.beforeTrade?.takeProfit || ''}
                      onChange={(e) =>
                        patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), takeProfit: e.target.value } })
                      }
                      placeholder="Price"
                      className="w-full px-3.5 py-2.5 rounded-xl border mp-border mp-surface font-mono tabular-nums mp-text"
                    />
                  </label>
                </div>

                {/* Before-Entry Chart Screenshot (Drag & Drop or Browse) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium mp-muted">Before-entry chart screenshot (optional)</span>
                    <button
                      type="button"
                      onClick={() => beforeImgInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload chart</span>
                    </button>
                    <input
                      ref={beforeImgInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleImageFiles(e.target.files, 'before')}
                    />
                  </div>

                  {uploadError && (
                    <p className="text-xs px-3 py-2 rounded-xl mp-red-bg">{uploadError}</p>
                  )}

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => beforeImgInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        beforeImgInputRef.current?.click();
                      }
                    }}
                    onDragEnter={(e) => handleDragOverSlot(e, 'before')}
                    onDragOver={(e) => handleDragOverSlot(e, 'before')}
                    onDragLeave={(e) => handleDragLeaveSlot(e, 'before')}
                    onDrop={(e) => handleDropSlot(e, 'before')}
                    className={`w-full rounded-2xl border border-dashed transition-all cursor-pointer flex items-center justify-center gap-3 ${
                      beforeAttachments.length === 0 ? 'py-8 px-6 flex-col' : 'py-3.5 px-5'
                    } ${dragSlot === 'before' ? 'mp-green-border scale-[1.005]' : 'mp-border hover:mp-green-border'}`}
                    style={{
                      backgroundColor: dragSlot === 'before' ? 'var(--mp-green-soft)' : 'var(--mp-surface)',
                    }}
                  >
                    <ImageIcon className={`shrink-0 ${beforeAttachments.length === 0 ? 'w-5 h-5' : 'w-4 h-4'} ${dragSlot === 'before' ? 'mp-green' : 'mp-muted'}`} />
                    <div className={beforeAttachments.length === 0 ? 'text-center space-y-0.5' : 'flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs'}>
                      <p className={`text-xs font-medium ${dragSlot === 'before' ? 'mp-green' : 'mp-text'}`}>
                        {uploadingSlot === 'before'
                          ? 'Uploading screenshot to cloud…'
                          : dragSlot === 'before'
                            ? 'Drop screenshot to attach'
                            : beforeAttachments.length === 0
                              ? 'Drag and drop before-entry screenshot here'
                              : 'Drop more before-entry screenshots here or click to browse'}
                      </p>
                      {beforeAttachments.length === 0 && (
                        <p className="text-[11px] mp-faint">Or click to browse PNG, JPG, or WebP files</p>
                      )}
                    </div>
                  </div>

                  {beforeAttachments.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {beforeAttachments.map((att) => (
                        <div key={att.id} className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm">
                          {imgUrls[att.id] ? (
                            <img src={imgUrls[att.id]} alt={att.name} className="w-full h-56 object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-full h-44 mp-surface-2 flex items-center justify-center text-xs mp-faint">
                              Restoring screenshot from cloud…
                            </div>
                          )}
                          <div className="p-3 flex items-center justify-between gap-2 text-xs">
                            <span className="truncate mp-muted">{att.name}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              {imgUrls[att.id] && (
                                <a href={imgUrls[att.id]} download={att.name} className="p-1.5 rounded-lg hover:mp-surface-2 mp-muted">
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
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* ── CHAPTER 02: The Entry & Tickable Entry Confirmations ── */}
              <section ref={chapterEntryRef} className="scroll-mt-32 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3 pb-2 border-b mp-border-subtle">
                  <div>
                    <p className="text-xs font-mono mp-green">Chapter 02</p>
                    <h2 className="text-xl font-semibold mt-0.5">The Entry &amp; Confirmations</h2>
                  </div>
                  {checklists.length > 0 && (
                    <select
                      onChange={(e) => {
                        if (e.target.value) applyChecklistTemplate(e.target.value);
                      }}
                      defaultValue=""
                      className="text-xs px-3.5 py-2 rounded-full border mp-border mp-surface mp-text"
                    >
                      <option value="">Load checklist template…</option>
                      {checklists.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Tickable Confirmations List */}
                <div className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm">
                  <div className="px-5 py-3.5 border-b mp-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium mp-text">
                      {draft.checklistSnapshot?.templateName || 'Entry Confirmations'}
                    </span>
                    <span className="font-mono tabular-nums mp-muted">
                      {checklistStats.checked}/{checklistStats.total} confirmed
                      {checklistStats.mandTotal > 0 ? ` · ${checklistStats.mandChecked}/${checklistStats.mandTotal} mandatory` : ''}
                    </span>
                  </div>

                  {(!draft.checklistSnapshot || draft.checklistSnapshot.items.length === 0) ? (
                    <div className="p-6 text-xs mp-faint">
                      No confirmations added yet. Add one below or load a template above.
                    </div>
                  ) : (
                    <div className="divide-y mp-border-subtle">
                      {draft.checklistSnapshot.items.map((item, idx) => (
                        <div key={item.id} className="px-5 py-4 space-y-2.5">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                const nextItems = draft.checklistSnapshot!.items.map((x, i) =>
                                  i === idx ? { ...x, checked: !x.checked } : x
                                );
                                patchDraft(
                                  { checklistSnapshot: { ...draft.checklistSnapshot!, items: nextItems } },
                                  true
                                );
                              }}
                              className="flex-1 flex items-start gap-3 text-left cursor-pointer"
                            >
                              {item.checked ? (
                                <CheckSquare className="w-5 h-5 mt-0.5 shrink-0 mp-green mp-check-pop" />
                              ) : (
                                <Square className="w-5 h-5 mt-0.5 shrink-0 mp-faint" />
                              )}
                              <span className={`text-sm leading-snug ${item.checked ? 'mp-text font-medium' : 'mp-muted'}`}>
                                {item.label}
                                <span className="ml-2 text-[11px] font-mono mp-faint font-normal">
                                  {item.mandatory ? 'Mandatory' : 'Optional'}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveConfirmation(item.id)}
                              className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-surface-2 cursor-pointer shrink-0"
                              aria-label="Remove confirmation"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {!item.checked && item.mandatory && (
                            <input
                              value={item.note || ''}
                              onChange={(e) => {
                                const nextItems = draft.checklistSnapshot!.items.map((x, i) =>
                                  i === idx ? { ...x, note: e.target.value } : x
                                );
                                patchDraft({
                                  checklistSnapshot: { ...draft.checklistSnapshot!, items: nextItems },
                                });
                              }}
                              placeholder="Why was this mandatory confirmation skipped?"
                              className="ml-8 w-[calc(100%-2rem)] px-3 py-1.5 text-xs rounded-xl border border-transparent mp-surface-2 mp-text"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Custom Confirmation Inline */}
                  <div className="p-4 border-t mp-border-subtle mp-surface-2/50 flex flex-wrap items-center gap-2.5">
                    <input
                      value={newConfirmText}
                      onChange={(e) => setNewConfirmText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddInlineConfirmation())}
                      placeholder="Add an entry confirmation (e.g. BOS on M15, spread normal)…"
                      className="flex-1 min-w-[200px] px-3.5 py-2 text-xs rounded-xl border border-transparent mp-surface mp-text"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs mp-muted cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newConfirmMandatory}
                        onChange={(e) => setNewConfirmMandatory(e.target.checked)}
                        className="accent-emerald-600"
                      />
                      <span>Mandatory</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAddInlineConfirmation}
                      className="px-3.5 py-2 text-xs font-medium rounded-full mp-surface border mp-border hover:opacity-85 cursor-pointer"
                    >
                      + Add confirmation
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted font-medium">Entry execution notes</span>
                    <textarea
                      rows={3}
                      value={draft.duringTrade?.decisions || ''}
                      onChange={(e) =>
                        patchDraft({ duringTrade: { ...(draft.duringTrade || {}), decisions: e.target.value } })
                      }
                      placeholder="How did you enter? Limit, market, confirmation candle, slippage?"
                      className="w-full px-4 py-3 rounded-2xl border mp-border mp-surface mp-text text-sm leading-relaxed"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted font-medium">Adjustments during trade</span>
                    <textarea
                      rows={3}
                      value={draft.duringTrade?.adjustments || ''}
                      onChange={(e) =>
                        patchDraft({ duringTrade: { ...(draft.duringTrade || {}), adjustments: e.target.value } })
                      }
                      placeholder="Any partials, stop moved to breakeven, or scaling decisions?"
                      className="w-full px-4 py-3 rounded-2xl border mp-border mp-surface mp-text text-sm leading-relaxed"
                    />
                  </label>
                </div>
              </section>

              {/* ── CHAPTER 03: Final Close Screenshot & Why Closed ── */}
              <section ref={chapterCloseRef} className="scroll-mt-32 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b mp-border-subtle">
                  <div>
                    <p className="text-xs font-mono mp-green">Chapter 03</p>
                    <h2 className="text-xl font-semibold mt-0.5">Close &amp; Final Screenshot</h2>
                  </div>
                  <p className="text-xs mp-faint">Document the exit honestly — whether TP, SL, or early close.</p>
                </div>

                {/* Big Final Close Screenshot Drag & Drop Uploader / Showcase */}
                <div className="space-y-4">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => closeImgInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        closeImgInputRef.current?.click();
                      }
                    }}
                    onDragEnter={(e) => handleDragOverSlot(e, 'close')}
                    onDragOver={(e) => handleDragOverSlot(e, 'close')}
                    onDragLeave={(e) => handleDragLeaveSlot(e, 'close')}
                    onDrop={(e) => handleDropSlot(e, 'close')}
                    className={`w-full rounded-2xl border border-dashed transition-all flex items-center justify-center gap-3 cursor-pointer ${
                      closeAttachments.length === 0 ? 'py-12 px-6 flex-col' : 'py-3.5 px-5'
                    } ${dragSlot === 'close' ? 'mp-green-border scale-[1.005]' : 'mp-border hover:mp-green-border'}`}
                    style={{
                      backgroundColor: dragSlot === 'close' ? 'var(--mp-green-soft)' : 'var(--mp-surface)',
                    }}
                  >
                    <div
                      className={`rounded-2xl flex items-center justify-center shrink-0 ${
                        closeAttachments.length === 0 ? 'w-12 h-12 mp-surface-2' : 'w-7 h-7'
                      } ${dragSlot === 'close' ? 'mp-green' : 'mp-muted'}`}
                    >
                      <ImageIcon className={closeAttachments.length === 0 ? 'w-6 h-6' : 'w-4 h-4'} />
                    </div>
                    <div className={closeAttachments.length === 0 ? 'text-center space-y-1' : 'text-xs'}>
                      <p className={`${closeAttachments.length === 0 ? 'text-sm' : 'text-xs'} font-medium ${dragSlot === 'close' ? 'mp-green' : 'mp-text'}`}>
                        {uploadingSlot === 'close'
                          ? 'Uploading close screenshot to cloud…'
                          : dragSlot === 'close'
                            ? 'Drop close screenshot to attach'
                            : closeAttachments.length === 0
                              ? 'Drag and drop final close screenshot here'
                              : 'Drop another close screenshot here or click to browse'}
                      </p>
                      {closeAttachments.length === 0 && (
                        <p className="text-xs mp-faint">Or click to browse — captures the closed chart, exit mark, and final outcome.</p>
                      )}
                    </div>
                  </div>

                  {closeAttachments.length > 0 && (
                    <div className="grid grid-cols-1 gap-4">
                      {closeAttachments.map((att) => (
                        <div key={att.id} className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm">
                          {imgUrls[att.id] ? (
                            <img
                              src={imgUrls[att.id]}
                              alt={att.name}
                              className="w-full max-h-[460px] object-contain bg-black/5 dark:bg-black/30"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-full h-56 mp-surface-2 flex items-center justify-center text-xs mp-faint">
                              Restoring screenshot from cloud…
                            </div>
                          )}
                          <div className="px-4 py-3 border-t mp-border-subtle flex items-center justify-between gap-2 text-xs">
                            <span className="truncate mp-muted">{att.name}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {imgUrls[att.id] && (
                                <a
                                  href={imgUrls[att.id]}
                                  download={att.name}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:mp-surface-2 mp-muted"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteAttachment(att)}
                                className="p-1.5 rounded-lg hover:mp-surface-2 mp-red cursor-pointer"
                                aria-label="Remove close screenshot"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <input
                    ref={closeImgInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleImageFiles(e.target.files, 'close')}
                  />
                </div>

                {/* Why Closed */}
                <label className="block space-y-1.5 text-xs">
                  <span className="mp-muted font-medium">Why did you close this trade?</span>
                  <textarea
                    rows={4}
                    value={draft.afterTrade?.closeReason || ''}
                    onChange={(e) =>
                      patchDraft({ afterTrade: { ...(draft.afterTrade || {}), closeReason: e.target.value } })
                    }
                    placeholder="Did it hit take-profit or stop-loss as planned? Did you close early out of fear, take discretion at a key level, or cut on invalidation?"
                    className="w-full px-4 py-3.5 rounded-2xl border mp-border mp-surface mp-text text-[15px] leading-relaxed"
                  />
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted font-medium">Lessons learned</span>
                    <textarea
                      rows={3}
                      value={draft.afterTrade?.lessons || ''}
                      onChange={(e) =>
                        patchDraft({ afterTrade: { ...(draft.afterTrade || {}), lessons: e.target.value } })
                      }
                      placeholder="What did this execution teach you about your edge?"
                      className="w-full px-4 py-3 rounded-2xl border mp-border mp-surface mp-text text-sm leading-relaxed"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="mp-muted font-medium">Next concrete action</span>
                    <textarea
                      rows={3}
                      value={draft.afterTrade?.nextAction || ''}
                      onChange={(e) =>
                        patchDraft({ afterTrade: { ...(draft.afterTrade || {}), nextAction: e.target.value } })
                      }
                      placeholder="One specific adjustment for your next trade."
                      className="w-full px-4 py-3 rounded-2xl border mp-border mp-surface mp-text text-sm leading-relaxed"
                    />
                  </label>
                </div>
              </section>

              {/* ── CHAPTER 04: Emotional Stats, Emotional Journals & Voice Notes ── */}
              <section ref={chapterEmotionRef} className="scroll-mt-32 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b mp-border-subtle">
                  <div>
                    <p className="text-xs font-mono mp-green">Chapter 04</p>
                    <h2 className="text-xl font-semibold mt-0.5">Emotional Stats, Journal &amp; Voice Notes</h2>
                  </div>
                  <p className="text-xs mp-faint">Your inner state belongs right beside the trade.</p>
                </div>

                {/* Emotional Stats Card */}
                <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <label className="space-y-1.5 text-xs">
                      <span className="mp-muted font-medium">State before entry</span>
                      <input
                        value={draft.beforeTrade?.emotionalState || ''}
                        onChange={(e) =>
                          patchDraft({ beforeTrade: { ...(draft.beforeTrade || {}), emotionalState: e.target.value } })
                        }
                        placeholder="Calm, focused, anxious, eager to recover…"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text text-sm"
                      />
                    </label>
                    <label className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="mp-muted font-medium">Confidence rating</span>
                        <span className="font-mono tabular-nums mp-green font-semibold">
                          {draft.confidence ?? 5}/10
                        </span>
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

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="space-y-1.5 text-xs">
                      <span className="mp-muted font-medium">Emotional changes &amp; urges during trade</span>
                      <textarea
                        rows={3}
                        value={draft.duringTrade?.urges || ''}
                        onChange={(e) =>
                          patchDraft({ duringTrade: { ...(draft.duringTrade || {}), urges: e.target.value } })
                        }
                        placeholder="Urge to exit early, widen stop, check the chart every minute…"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text text-sm leading-relaxed"
                      />
                    </label>
                    <label className="space-y-1.5 text-xs">
                      <span className="mp-muted font-medium">Emotional response after close</span>
                      <textarea
                        rows={3}
                        value={draft.afterTrade?.emotionalResponse || ''}
                        onChange={(e) =>
                          patchDraft({ afterTrade: { ...(draft.afterTrade || {}), emotionalResponse: e.target.value } })
                        }
                        placeholder="Relief, pride in discipline, frustration, FOMO, neutrality…"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text text-sm leading-relaxed"
                      />
                    </label>
                  </div>

                  {/* Quick Linked Emotional Check-in Logger */}
                  <div className="pt-4 border-t mp-border-subtle space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Log an emotional check-in for this book</h3>
                      <span className="text-xs mp-faint font-mono">{entryCheckIns.length} saved</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="mp-muted">Moment</span>
                        <select
                          value={ciPhase}
                          onChange={(e) => setCiPhase(e.target.value as CheckInPhase)}
                          className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                        >
                          <option value="before_trading">Before trading</option>
                          <option value="before_entry">Before entry</option>
                          <option value="during_trade">During trade</option>
                          <option value="after_trade">After close</option>
                        </select>
                      </label>
                      <label className="space-y-1 col-span-1 sm:col-span-2">
                        <span className="mp-muted">Emotion</span>
                        <input
                          value={ciEmotion}
                          onChange={(e) => setCiEmotion(e.target.value)}
                          placeholder="e.g. Hesitant, calm, FOMO"
                          className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="mp-muted">Intensity ({ciIntensity}/10)</span>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={ciIntensity}
                          onChange={(e) => setCiIntensity(Number(e.target.value))}
                          className="w-full accent-emerald-600 mt-2"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      <label className="space-y-1">
                        <div className="flex justify-between">
                          <span className="mp-muted">Stress</span>
                          <span className="font-mono tabular-nums">{ciStress}/10</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={ciStress}
                          onChange={(e) => setCiStress(Number(e.target.value))}
                          className="w-full accent-emerald-600"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between">
                          <span className="mp-muted">Readiness</span>
                          <span className="font-mono tabular-nums">{ciReadiness}/10</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={ciReadiness}
                          onChange={(e) => setCiReadiness(Number(e.target.value))}
                          className="w-full accent-emerald-600"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between">
                          <span className="mp-muted">Loss acceptance</span>
                          <span className="font-mono tabular-nums">{ciLossAccept}/10</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={ciLossAccept}
                          onChange={(e) => setCiLossAccept(Number(e.target.value))}
                          className="w-full accent-emerald-600"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <input
                        value={ciTrigger}
                        onChange={(e) => setCiTrigger(e.target.value)}
                        placeholder="Trigger (what sparked this feeling?)"
                        className="w-full px-3.5 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          value={ciUrge}
                          onChange={(e) => setCiUrge(e.target.value)}
                          placeholder="Urge (what did it push you to do?)"
                          className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                        />
                        <button
                          type="button"
                          disabled={ciSaving}
                          onClick={handleSaveBookCheckIn}
                          className="px-4 py-2 rounded-full font-medium shrink-0 cursor-pointer disabled:opacity-50"
                          style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                        >
                          {ciSaving ? 'Saving…' : 'Log'}
                        </button>
                      </div>
                    </div>

                    {entryCheckIns.length > 0 && (
                      <div className="divide-y mp-border-subtle pt-1">
                        {entryCheckIns.map((ci) => (
                          <div key={ci.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                            <div className="space-y-0.5">
                              <p className="font-medium mp-text">
                                {ci.emotionLabel || 'Check-in'} · {ci.emotionIntensity}/10
                                <span className="ml-2 mp-faint font-mono font-normal">
                                  {ci.phase.replace('_', ' ')}
                                  {ci.stress ? ` · Stress ${ci.stress}` : ''}
                                  {ci.readiness ? ` · Readiness ${ci.readiness}` : ''}
                                  {ci.lossAcceptance ? ` · Loss acc. ${ci.lossAcceptance}` : ''}
                                </span>
                              </p>
                              {(ci.trigger || ci.urge) && (
                                <p className="mp-muted">
                                  {ci.trigger ? `Trigger: ${ci.trigger}` : ''}
                                  {ci.trigger && ci.urge ? ' · ' : ''}
                                  {ci.urge ? `Urge: ${ci.urge}` : ''}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteCheckIn(ci.id)}
                              className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-surface-2 cursor-pointer"
                              aria-label="Delete check-in"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Free-Form Emotional Journal */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold">Emotional journal</h3>
                    <span className="text-xs mp-faint">Preserved separately from AI analysis.</span>
                  </div>
                  <textarea
                    rows={7}
                    value={draft.reflection || ''}
                    onChange={(e) => patchDraft({ reflection: e.target.value })}
                    placeholder="Write freely about how you thought, felt, and behaved across this trade. Your original voice stays untouched…"
                    className="w-full px-5 py-4 rounded-2xl border mp-border mp-surface mp-shadow-sm mp-text text-[15px] leading-relaxed"
                  />
                </div>

                {/* Embedded Voice Notes */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold">Voice notes</h3>
                    <span className="text-xs mp-faint font-mono">
                      {(draft.voiceNotesMeta || []).length} recorded
                    </span>
                  </div>
                  <VoiceRecorder
                    entryId={draft.id}
                    voiceNotes={draft.voiceNotesMeta || []}
                    onChange={(next) => patchDraft({ voiceNotesMeta: next }, true)}
                    defaultAiConsent={Boolean(preferences?.aiAudioConsentDefault)}
                  />
                </div>
              </section>

              {/* Tags */}
              <section className="pt-6 border-t mp-border-subtle space-y-2.5">
                <h3 className="text-xs font-semibold mp-muted">Tags</h3>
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
                    className="px-2 py-1 text-xs bg-transparent border-b mp-border mp-text w-36"
                  />
                </div>
              </section>
            </>
          )}

          {/* ── Secondary Tab: AI Coach Review (kept cleanly separate from book prose) ── */}
          {bookTab === 'review' && (
            <section className="space-y-6">
              <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
                <div>
                  <h3 className="text-base font-semibold">Evidence-led AI Coach review</h3>
                  <p className="text-xs mp-muted mt-1 leading-relaxed">
                    AI reviews are stored separately from your original journal writing and voice notes. Your voice and text remain untouched.
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={coachConsent}
                      onChange={(e) => setCoachConsent(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    <span>I explicitly consent to sending this book’s text and confirmations to the AI Coach.</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none mp-muted">
                    <input
                      type="checkbox"
                      checked={coachIncludeTranscript}
                      onChange={(e) => setCoachIncludeTranscript(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    <span>Also include voice-note transcripts (if available)</span>
                  </label>
                </div>

                {coachError && <div className="p-3.5 rounded-xl mp-red-bg text-xs">{coachError}</div>}

                <button
                  type="button"
                  disabled={coachBusy}
                  onClick={handleRunAiCoach}
                  className="px-5 py-2.5 text-xs font-semibold rounded-full mp-shadow-sm cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                >
                  {coachBusy ? 'Reviewing evidence…' : 'Run AI Coach review'}
                </button>
              </div>

              {entryReviews.length === 0 ? (
                <div className="p-8 rounded-2xl mp-surface border mp-border text-center text-xs mp-faint space-y-2">
                  <BookOpen className="w-5 h-5 mx-auto opacity-50" />
                  <p>No AI Coach reviews saved for this book yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {entryReviews.map((rev) => (
                    <div key={rev.id} className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
                      <div className="flex items-center justify-between gap-2 border-b mp-border-subtle pb-3">
                        <div>
                          <p className="text-sm font-semibold">{rev.processVerdict || 'Coach Review'}</p>
                          <p className="text-[11px] font-mono mp-faint">Separate AI record · {rev.model}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteAiReview(rev.id)}
                          className="p-1.5 rounded-lg hover:mp-surface-2 mp-faint hover:mp-red cursor-pointer"
                          aria-label="Delete AI review"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-sm leading-relaxed mp-text">{rev.summary}</p>
                      {(rev.strengths || []).length > 0 && (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold mp-green">Process strengths</p>
                          <ul className="list-disc pl-5 space-y-1 text-xs mp-muted">
                            {rev.strengths!.map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                      )}
                      {(rev.challenges || []).length > 0 && (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold mp-red">Accountability challenges</p>
                          <ul className="list-disc pl-5 space-y-1 text-xs mp-muted">
                            {rev.challenges!.map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                      )}
                      {(rev.correctiveExercises || []).length > 0 && (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold mp-text">Corrective exercises</p>
                          <ul className="list-disc pl-5 space-y-1 text-xs mp-muted">
                            {rev.correctiveExercises!.map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                      )}
                      {(rev.evidenceRefs || []).length > 0 && (
                        <p className="text-[11px] font-mono mp-faint pt-2 border-t mp-border-subtle">
                          Evidence cited: {rev.evidenceRefs!.join(' · ')}
                        </p>
                      )}
                    </div>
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
                  Immutable log of material changes such as Live/Demo classification updates.
                </p>
              </div>
              {entryAudits.length === 0 ? (
                <p className="text-xs mp-faint">No audited classification changes recorded for this book.</p>
              ) : (
                <div className="mp-surface border mp-border rounded-2xl divide-y mp-border-subtle overflow-hidden mp-shadow-sm">
                  {entryAudits.map((a) => (
                    <div key={a.id} className="px-5 py-3.5 text-xs space-y-1">
                      <p className="font-medium">
                        {a.fieldChanged || a.action}: <span className="font-mono">{a.previousValue}</span> →{' '}
                        <span className="font-mono">{a.newValue}</span>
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
      {openingBook && (
        <BookOpenOverlay
          book={openingBook}
          onRevealUnderlying={handleRevealOpeningBook}
          onComplete={handleFinishOpeningBook}
        />
      )}
    </div>
  );
}
