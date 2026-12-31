import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlaskConical,
  Plus,
  Search,
  ImagePlus,
  BookOpen,
  Trash2,
  X,
  Calendar,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  Clock,
  TrendingUp,
  TrendingDown,
  ZoomIn,
  Upload,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type {
  AttachmentMeta,
  JournalEntry,
  TradeDirection,
  TradeOutcome,
} from '../types/mindpip';
import { formatMoney, formatShortDate, netRealised, nowTimeHM, todayISO } from '../lib/format';
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../lib/mediaVault';
import { makeId } from '../lib/firebase';
import { isCoverRecipe, pickNextUnusedCoverRecipe } from '../lib/covers';
import { InstrumentSelector } from './InstrumentSelector';

const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1H', '4H', 'Daily', 'Weekly'];

function BacktestThumb({
  attachment,
  onClick,
  urlCache,
  onUrlLoaded,
}: {
  attachment: AttachmentMeta;
  onClick: () => void;
  urlCache: Record<string, string>;
  onUrlLoaded: (id: string, url: string) => void;
}) {
  const cached = urlCache[attachment.id];

  useEffect(() => {
    if (cached) return;
    let active = true;
    getMediaBlob(attachment.vaultKey)
      .then((blob) => {
        if (!active || !blob) return;
        const url = URL.createObjectURL(blob);
        onUrlLoaded(attachment.id, url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [attachment.id, attachment.vaultKey, cached, onUrlLoaded]);

  if (!cached) {
    return (
      <div className="w-full h-full flex items-center justify-center mp-surface-2 text-[11px] mp-faint">
        Loading chart…
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="group/thumb relative w-full h-full overflow-hidden cursor-zoom-in block"
      aria-label={`View screenshot ${attachment.name}`}
    >
      <img
        src={cached}
        alt={attachment.name}
        className="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-[1.03]"
      />
      <span className="absolute right-2 bottom-2 p-1.5 rounded-lg bg-black/55 text-white opacity-0 group-hover/thumb:opacity-100 transition-opacity">
        <ZoomIn className="w-3.5 h-3.5" />
      </span>
    </button>
  );
}

interface PendingShot {
  id: string;
  file: File;
  previewUrl: string;
}

export function BacktestView({
  onOpenEntry,
}: {
  onOpenEntry: (id: string) => void;
}) {
  const {
    entries,
    notebooks,
    sections,
    strategies,
    preferences,
    createNotebook,
    createSection,
    createEntry,
    updateEntry,
    deleteEntry,
  } = useApp();

  const currency = preferences?.currency || 'USD';

  // Filters & view state
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [instrumentFilter, setInstrumentFilter] = useState('All');
  const [strategyFilter, setStrategyFilter] = useState('All');
  const [outcomeFilter, setOutcomeFilter] = useState<'All' | TradeOutcome>('All');
  const [timeframeFilter, setTimeframeFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'fromDate' | 'logged' | 'r' | 'pnl'>('fromDate');

  // Media preview cache for screenshots
  const [urlCache, setUrlCache] = useState<Record<string, string>>({});
  const urlCacheRef = useRef<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<{ items: AttachmentMeta[]; index: number } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [uploadingEntryId, setUploadingEntryId] = useState<string | null>(null);
  const quickShotInputRef = useRef<HTMLInputElement | null>(null);
  const quickShotTargetIdRef = useRef<string | null>(null);

  // Create Backtest modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [btTitle, setBtTitle] = useState('');
  const [btFromDate, setBtFromDate] = useState(todayISO());
  const [btToDate, setBtToDate] = useState('');
  const [btTimeframe, setBtTimeframe] = useState('15m');
  const [btInstrument, setBtInstrument] = useState('');
  const [btDirection, setBtDirection] = useState<TradeDirection>('Long');
  const [btStrategy, setBtStrategy] = useState('');
  const [btOutcome, setBtOutcome] = useState<TradeOutcome>('Win');
  const [btPnL, setBtPnL] = useState('');
  const [btAchievedR, setBtAchievedR] = useState('');
  const [btEntryPrice, setBtEntryPrice] = useState('');
  const [btStopLoss, setBtStopLoss] = useState('');
  const [btTakeProfit, setBtTakeProfit] = useState('');
  const [btNotes, setBtNotes] = useState('');
  const [pendingShots, setPendingShots] = useState<PendingShot[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const modalFileRef = useRef<HTMLInputElement | null>(null);

  const registerUrl = (id: string, url: string) => {
    urlCacheRef.current[id] = url;
    setUrlCache((prev) => (prev[id] ? prev : { ...prev, [id]: url }));
  };

  useEffect(() => {
    return () => {
      Object.values(urlCacheRef.current).forEach((u) => {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
      });
    };
  }, []);

  const allBacktests = useMemo(
    () => entries.filter((e) => e.accountType === 'Backtest'),
    [entries]
  );

  const instruments = useMemo(
    () => Array.from(new Set(allBacktests.map((e) => e.instrument).filter(Boolean) as string[])).sort(),
    [allBacktests]
  );

  const btStrategies = useMemo(
    () => Array.from(new Set(allBacktests.map((e) => e.strategyName).filter(Boolean) as string[])).sort(),
    [allBacktests]
  );

  const timeframes = useMemo(
    () => Array.from(new Set(allBacktests.map((e) => e.backtestTimeframe).filter(Boolean) as string[])).sort(),
    [allBacktests]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allBacktests.filter((e) => {
      if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) return false;
      if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) return false;
      if (outcomeFilter !== 'All' && e.outcome !== outcomeFilter) return false;
      if (timeframeFilter !== 'All' && e.backtestTimeframe !== timeframeFilter) return false;
      if (!q) return true;
      const hay = [
        e.title,
        e.instrument,
        e.strategyName,
        e.backtestFromDate,
        e.backtestToDate,
        e.backtestTimeframe,
        e.reflection,
        e.beforeTrade?.tradingSetup,
        e.afterTrade?.lessons,
        ...(e.tags || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    list.sort((a, b) => {
      if (sortBy === 'fromDate') {
        const ad = a.backtestFromDate || a.date || '';
        const bd = b.backtestFromDate || b.date || '';
        return bd.localeCompare(ad) || (b.date || '').localeCompare(a.date || '');
      }
      if (sortBy === 'r') return (b.achievedR ?? -999) - (a.achievedR ?? -999);
      if (sortBy === 'pnl') return netRealised(b) - netRealised(a);
      return (b.date || '').localeCompare(a.date || '') || (b.id || '').localeCompare(a.id || '');
    });
    return list;
  }, [allBacktests, instrumentFilter, strategyFilter, outcomeFilter, timeframeFilter, searchQuery, sortBy]);

  // Isolated backtest statistics
  const stats = useMemo(() => {
    const closed = allBacktests.filter((e) => e.outcome === 'Win' || e.outcome === 'Loss' || e.outcome === 'Breakeven');
    const wins = closed.filter((e) => e.outcome === 'Win');
    const losses = closed.filter((e) => e.outcome === 'Loss');
    const winRate = closed.length > 0 ? (wins.length / closed.length) * 100 : 0;
    const net = closed.reduce((s, e) => s + netRealised(e), 0);
    const grossWin = wins.reduce((s, e) => s + Math.max(0, netRealised(e)), 0);
    const grossLoss = Math.abs(losses.reduce((s, e) => s + Math.min(0, netRealised(e)), 0));
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0;
    const rVals = closed.map((e) => e.achievedR).filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
    const avgR = rVals.length > 0 ? rVals.reduce((s, v) => s + v, 0) / rVals.length : null;
    const totalShots = allBacktests.reduce((s, e) => s + (e.attachmentsMeta?.length || 0), 0);
    return { total: allBacktests.length, closed: closed.length, wins: wins.length, losses: losses.length, winRate, net, profitFactor, avgR, totalShots };
  }, [allBacktests]);

  const resetModal = () => {
    pendingShots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setBtTitle('');
    setBtFromDate(todayISO());
    setBtToDate('');
    setBtTimeframe('15m');
    setBtInstrument('');
    setBtDirection('Long');
    setBtStrategy('');
    setBtOutcome('Win');
    setBtPnL('');
    setBtAchievedR('');
    setBtEntryPrice('');
    setBtStopLoss('');
    setBtTakeProfit('');
    setBtNotes('');
    setPendingShots([]);
    setFormError(null);
    setDragOver(false);
  };

  const openCreateModal = () => {
    resetModal();
    setCreateOpen(true);
  };

  const addPendingFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    const arr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (arr.length === 0) {
      setFormError('Please select image files (PNG, JPG, WebP, etc.).');
      return;
    }
    setFormError(null);
    const next: PendingShot[] = arr.map((file) => ({
      id: makeId('img'),
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPendingShots((prev) => [...prev, ...next].slice(0, 12));
  };

  const removePendingShot = (id: string) => {
    setPendingShots((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((s) => s.id !== id);
    });
  };

  const ensureNotebookAndSection = async (): Promise<{ nbId: string; secId: string }> => {
    let nbId = notebooks[0]?.id;
    if (!nbId) {
      nbId = await createNotebook({
        title: 'Trading Journal',
        category: 'trading',
        defaultAccountType: preferences?.defaultAccountType || 'Demo',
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
    return { nbId, secId };
  };

  const handleSaveBacktest = async (openAfter: boolean) => {
    if (!btFromDate) {
      setFormError('Please choose the date you are backtesting from.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const { nbId, secId } = await ensureNotebookAndSection();
      const dateStr = todayISO();
      const computedTitle =
        btTitle.trim() ||
        `${btInstrument || 'Market'} — Backtest (${btFromDate})`;

      const existingCoverOverrides: Record<string, string> = {};
      for (const e of entries) {
        if (isCoverRecipe(e.coverColor)) existingCoverOverrides[e.id] = e.coverColor!;
      }
      const freshCoverRecipe = pickNextUnusedCoverRecipe(
        entries.map((e) => e.id),
        existingCoverOverrides
      );

      const newId = await createEntry({
        notebookId: nbId,
        sectionId: secId,
        entryType: 'trade',
        title: computedTitle,
        date: dateStr,
        time: nowTimeHM(),
        accountType: 'Backtest',
        backtestFromDate: btFromDate,
        backtestToDate: btToDate || undefined,
        backtestTimeframe: btTimeframe || undefined,
        instrument: btInstrument || undefined,
        direction: btDirection,
        strategyName: btStrategy.trim() || undefined,
        outcome: btOutcome,
        realisedPnL: btPnL.trim() === '' ? null : Number(btPnL),
        achievedR: btAchievedR.trim() === '' ? null : Number(btAchievedR),
        beforeTrade:
          btEntryPrice || btStopLoss || btTakeProfit
            ? {
                intendedEntry: btEntryPrice || undefined,
                stopLoss: btStopLoss || undefined,
                takeProfit: btTakeProfit || undefined,
              }
            : {},
        reflection: btNotes.trim(),
        tags: ['backtest'],
        coverColor: freshCoverRecipe,
      });

      if (!newId) {
        setFormError('Could not save backtest entry. Please try again.');
        return;
      }

      // Upload attached screenshots directly into the existing cloud-backed media vault
      if (pendingShots.length > 0) {
        const metas: AttachmentMeta[] = [];
        for (const shot of pendingShots) {
          const vaultKey = `${newId}_${shot.id}`;
          await saveMediaBlob(vaultKey, shot.file);
          registerUrl(shot.id, URL.createObjectURL(shot.file));
          metas.push({
            id: shot.id,
            name: shot.file.name.slice(0, 100),
            mimeType: shot.file.type,
            sizeBytes: shot.file.size,
            addedAt: new Date().toISOString(),
            caption: 'before',
            vaultKey,
          });
        }
        await updateEntry(newId, { attachmentsMeta: metas });
      }

      setCreateOpen(false);
      resetModal();
      if (openAfter) onOpenEntry(newId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save backtest.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddShots = async (entry: JournalEntry, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;
    setUploadingEntryId(entry.id);
    try {
      const added: AttachmentMeta[] = [];
      for (const file of imageFiles) {
        const id = makeId('img');
        const vaultKey = `${entry.id}_${id}`;
        await saveMediaBlob(vaultKey, file);
        registerUrl(id, URL.createObjectURL(file));
        added.push({
          id,
          name: file.name.slice(0, 100),
          mimeType: file.type,
          sizeBytes: file.size,
          addedAt: new Date().toISOString(),
          caption: 'before',
          vaultKey,
        });
      }
      await updateEntry(entry.id, {
        attachmentsMeta: [...(entry.attachmentsMeta || []), ...added].slice(0, 20),
      });
    } finally {
      setUploadingEntryId(null);
      if (quickShotInputRef.current) quickShotInputRef.current.value = '';
    }
  };

  const handleDeleteBacktest = async (entry: JournalEntry) => {
    for (const m of entry.attachmentsMeta || []) {
      await deleteMediaBlob(m.vaultKey).catch(() => {});
    }
    await deleteEntry(entry.id);
    setDeleteConfirmId(null);
  };

  const openLightbox = (items: AttachmentMeta[], index: number) => {
    setLightbox({ items, index });
  };

  return (
    <div className="h-full overflow-y-auto mp-doodle-bg">
      <input
        ref={quickShotInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const targetId = quickShotTargetIdRef.current;
          const entry = allBacktests.find((x) => x.id === targetId);
          if (entry) void handleQuickAddShots(entry, e.target.files);
        }}
      />

      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sky-500 dark:text-sky-300 text-xs font-medium">
              <FlaskConical className="w-4 h-4" />
              <span>Isolated replay &amp; strategy testing</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight mp-text">Backtest Journal</h1>
            <p className="text-xs mp-muted max-w-xl">
              Record the historical date you backtested from, attach chart screenshots, and capture full reflections — kept completely separate from your Live and Demo analytics.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer shrink-0 mp-shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Backtest</span>
          </button>
        </div>

        {/* Hairline KPI Summary Strip (strictly Backtest data) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 rounded-2xl mp-surface border mp-border overflow-hidden divide-y md:divide-y-0 md:divide-x mp-border-subtle mp-shadow-sm">
          {[
            { label: 'Backtests', value: String(stats.total), sub: `${stats.closed} closed` },
            {
              label: 'Win Rate',
              value: stats.closed > 0 ? `${stats.winRate.toFixed(1)}%` : '—',
              sub: `${stats.wins}W · ${stats.losses}L`,
              tone: stats.closed > 0 ? (stats.winRate >= 50 ? 'mp-green' : 'mp-red') : 'mp-text',
            },
            {
              label: 'Avg R',
              value: stats.avgR !== null ? `${stats.avgR >= 0 ? '+' : ''}${stats.avgR.toFixed(2)}R` : '—',
              sub: 'Per closed trade',
              tone: stats.avgR !== null ? (stats.avgR >= 0 ? 'mp-green' : 'mp-red') : 'mp-text',
            },
            {
              label: 'Simulated Net',
              value: stats.closed > 0 ? formatMoney(stats.net, currency) : '—',
              sub: 'Backtest only',
              tone: stats.closed > 0 ? (stats.net > 0 ? 'mp-green' : stats.net < 0 ? 'mp-red' : 'mp-text') : 'mp-text',
            },
            {
              label: 'Profit Factor',
              value: stats.profitFactor === Infinity ? '∞' : stats.profitFactor > 0 ? stats.profitFactor.toFixed(2) : '—',
              sub: 'Gross W / L',
            },
            {
              label: 'Screenshots',
              value: String(stats.totalShots),
              sub: 'Saved to vault',
            },
          ].map((k) => (
            <div key={k.label} className="px-4 py-3.5 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] mp-faint">{k.label}</p>
              <p className={`text-lg font-mono font-semibold tabular-nums leading-tight ${k.tone || 'mp-text'}`}>
                {k.value}
              </p>
              <p className="text-[11px] mp-muted tabular-nums">{k.sub}</p>
            </div>
          ))}
        </div>

        {/* Filter & View Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 mp-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pair, strategy, backtest date, notes…"
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border mp-border mp-surface mp-text"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              aria-label="Filter by instrument"
              className="h-8 px-2.5 text-xs rounded-xl border mp-border mp-surface mp-text"
            >
              <option value="All">All pairs</option>
              {instruments.map((inst) => (
                <option key={inst} value={inst}>{inst}</option>
              ))}
            </select>

            <select
              value={strategyFilter}
              onChange={(e) => setStrategyFilter(e.target.value)}
              aria-label="Filter by strategy"
              className="h-8 px-2.5 text-xs rounded-xl border mp-border mp-surface mp-text"
            >
              <option value="All">All strategies</option>
              {btStrategies.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            <select
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value as 'All' | TradeOutcome)}
              aria-label="Filter by outcome"
              className="h-8 px-2.5 text-xs rounded-xl border mp-border mp-surface mp-text"
            >
              <option value="All">All outcomes</option>
              <option value="Win">Win</option>
              <option value="Loss">Loss</option>
              <option value="Breakeven">Breakeven</option>
              <option value="Open">Open</option>
              <option value="No Trade">No Trade</option>
            </select>

            {timeframes.length > 0 && (
              <select
                value={timeframeFilter}
                onChange={(e) => setTimeframeFilter(e.target.value)}
                aria-label="Filter by timeframe"
                className="h-8 px-2.5 text-xs rounded-xl border mp-border mp-surface mp-text"
              >
                <option value="All">All TFs</option>
                {timeframes.map((tf) => (
                  <option key={tf} value={tf}>{tf}</option>
                ))}
              </select>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'fromDate' | 'logged' | 'r' | 'pnl')}
              aria-label="Sort backtests"
              className="h-8 px-2.5 text-xs rounded-xl border mp-border mp-surface mp-text"
            >
              <option value="fromDate">Sort: Backtest date</option>
              <option value="logged">Sort: Date logged</option>
              <option value="r">Sort: R-Multiple</option>
              <option value="pnl">Sort: P&amp;L</option>
            </select>

            <div className="inline-flex items-center p-0.5 rounded-xl mp-surface-2 border mp-border">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'grid' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-faint hover:mp-text'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'table' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-faint hover:mp-text'
                }`}
                aria-label="Table view"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {allBacktests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-sky-500/35 mp-surface p-10 md:p-16 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/12 text-sky-500 dark:text-sky-300 flex items-center justify-center mx-auto">
              <FlaskConical className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold mp-text">Start your first backtest log</h2>
              <p className="text-xs mp-muted leading-relaxed">
                Pick the exact historical date you chose to backtest from, upload your chart screenshot, and record your setup and outcome. Every entry also opens directly inside your Journal book editor.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log first backtest
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl mp-surface border mp-border p-12 text-center space-y-2">
            <p className="text-sm font-medium mp-text">No backtests match your filters</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setInstrumentFilter('All');
                setStrategyFilter('All');
                setOutcomeFilter('All');
                setTimeframeFilter('All');
              }}
              className="text-xs text-sky-500 dark:text-sky-300 hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pb-8">
            {filtered.map((entry) => {
              const shots = entry.attachmentsMeta || [];
              const firstShot = shots[0];
              const net =
                entry.realisedPnL !== null && entry.realisedPnL !== undefined
                  ? netRealised(entry)
                  : null;
              const fromDate = entry.backtestFromDate || entry.date;
              const confirmingDelete = deleteConfirmId === entry.id;

              return (
                <article
                  key={entry.id}
                  className="rounded-2xl mp-surface border mp-border overflow-hidden flex flex-col mp-shadow-sm hover:border-sky-500/40 transition-colors"
                >
                  {/* Screenshot Header */}
                  <div className="relative h-44 mp-surface-2 border-b mp-border-subtle overflow-hidden">
                    {firstShot ? (
                      <BacktestThumb
                        attachment={firstShot}
                        urlCache={urlCache}
                        onUrlLoaded={registerUrl}
                        onClick={() => openLightbox(shots, 0)}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          quickShotTargetIdRef.current = entry.id;
                          quickShotInputRef.current?.click();
                        }}
                        className="w-full h-full flex flex-col items-center justify-center gap-2 mp-faint hover:text-sky-500 dark:hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-6 h-6" />
                        <span className="text-xs">
                          {uploadingEntryId === entry.id ? 'Uploading…' : 'Attach chart screenshot'}
                        </span>
                      </button>
                    )}

                    {/* Date Badge Overlay */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-sm text-[11px] font-mono text-white">
                      <Calendar className="w-3 h-3 text-sky-300" />
                      <span>From {formatShortDate(fromDate)}</span>
                      {entry.backtestToDate && (
                        <span className="opacity-70">→ {formatShortDate(entry.backtestToDate)}</span>
                      )}
                    </div>

                    {shots.length > 1 && (
                      <div className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-mono text-white">
                        {shots.length} screenshots
                      </div>
                    )}

                    {entry.backtestTimeframe && (
                      <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-sky-500/90 text-[10px] font-mono font-semibold text-slate-950">
                        {entry.backtestTimeframe}
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold mp-text truncate">{entry.title}</h3>
                        <p className="text-[11px] mp-muted flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono font-medium mp-text">{entry.instrument || 'No pair'}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            {entry.direction === 'Long' && <TrendingUp className="w-3 h-3 mp-green" />}
                            {entry.direction === 'Short' && <TrendingDown className="w-3 h-3 mp-red" />}
                            {entry.direction || 'N/A'}
                          </span>
                          {entry.strategyName && (
                            <>
                              <span>·</span>
                              <span className="truncate">{entry.strategyName}</span>
                            </>
                          )}
                        </p>
                      </div>

                      <span
                        className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                          entry.outcome === 'Win'
                            ? 'mp-green-bg mp-green'
                            : entry.outcome === 'Loss'
                              ? 'mp-red-bg mp-red'
                              : 'mp-surface-2 mp-muted'
                        }`}
                      >
                        {entry.outcome || 'Open'}
                      </span>
                    </div>

                    {/* Metrics */}
                    <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                      {entry.achievedR !== null && entry.achievedR !== undefined && (
                        <span className={entry.achievedR >= 0 ? 'mp-green font-semibold' : 'mp-red font-semibold'}>
                          {entry.achievedR >= 0 ? '+' : ''}
                          {entry.achievedR.toFixed(2)}R
                        </span>
                      )}
                      {net !== null && (
                        <span className={net > 0 ? 'mp-green' : net < 0 ? 'mp-red' : 'mp-muted'}>
                          {formatMoney(net, currency)}
                        </span>
                      )}
                      <span className="text-[10px] mp-faint ml-auto inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Logged {entry.date}
                      </span>
                    </div>

                    {entry.reflection && (
                      <p className="text-xs mp-muted line-clamp-2 leading-relaxed">{entry.reflection}</p>
                    )}

                    {/* Actions */}
                    <div className="mt-auto pt-3 border-t mp-border-subtle flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-500 dark:text-sky-300 hover:underline cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Open in Journal</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            quickShotTargetIdRef.current = entry.id;
                            quickShotInputRef.current?.click();
                          }}
                          disabled={uploadingEntryId === entry.id}
                          className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 hover:mp-text cursor-pointer disabled:opacity-50"
                          title="Add screenshot"
                          aria-label="Add screenshot"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                        </button>

                        {confirmingDelete ? (
                          <div className="flex items-center gap-1 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void handleDeleteBacktest(entry)}
                              className="px-2 py-1 rounded-md mp-red-bg mp-red font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-1.5 py-1 mp-muted cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(entry.id)}
                            className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-red-bg cursor-pointer"
                            title="Delete backtest"
                            aria-label="Delete backtest"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Dense Analytical Table View */
          <div className="rounded-2xl mp-surface border mp-border overflow-x-auto pb-1 mp-shadow-sm">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b mp-border-subtle text-left text-[10px] uppercase tracking-[0.1em] mp-faint">
                  <th className="py-3 px-4 font-semibold">Backtest From</th>
                  <th className="py-3 px-3 font-semibold">Title</th>
                  <th className="py-3 px-3 font-semibold">Pair</th>
                  <th className="py-3 px-3 font-semibold">TF</th>
                  <th className="py-3 px-3 font-semibold">Dir</th>
                  <th className="py-3 px-3 font-semibold">Strategy</th>
                  <th className="py-3 px-3 font-semibold">Outcome</th>
                  <th className="py-3 px-3 font-semibold text-right">R</th>
                  <th className="py-3 px-3 font-semibold text-right">Sim P&amp;L</th>
                  <th className="py-3 px-3 font-semibold text-center">Shots</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y mp-border-subtle">
                {filtered.map((entry) => {
                  const net =
                    entry.realisedPnL !== null && entry.realisedPnL !== undefined
                      ? netRealised(entry)
                      : null;
                  const shots = entry.attachmentsMeta || [];
                  return (
                    <tr key={entry.id} className="hover:mp-surface-2/50 transition-colors">
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap text-sky-600 dark:text-sky-300">
                        {entry.backtestFromDate || entry.date}
                      </td>
                      <td className="py-2.5 px-3 font-medium mp-text max-w-[220px] truncate">{entry.title}</td>
                      <td className="py-2.5 px-3 font-mono mp-muted whitespace-nowrap">{entry.instrument || '—'}</td>
                      <td className="py-2.5 px-3 font-mono mp-faint whitespace-nowrap">{entry.backtestTimeframe || '—'}</td>
                      <td className="py-2.5 px-3 mp-muted whitespace-nowrap">{entry.direction || '—'}</td>
                      <td className="py-2.5 px-3 mp-muted whitespace-nowrap max-w-[140px] truncate">{entry.strategyName || '—'}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            entry.outcome === 'Win'
                              ? 'mp-green-bg mp-green'
                              : entry.outcome === 'Loss'
                                ? 'mp-red-bg mp-red'
                                : 'mp-surface-2 mp-muted'
                          }`}
                        >
                          {entry.outcome || 'Open'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right whitespace-nowrap">
                        {entry.achievedR !== null && entry.achievedR !== undefined
                          ? `${entry.achievedR >= 0 ? '+' : ''}${entry.achievedR.toFixed(2)}R`
                          : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-mono tabular-nums text-right whitespace-nowrap ${
                          net === null ? 'mp-faint' : net > 0 ? 'mp-green' : net < 0 ? 'mp-red' : 'mp-muted'
                        }`}
                      >
                        {net !== null ? formatMoney(net, currency) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {shots.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => openLightbox(shots, 0)}
                            className="text-sky-500 dark:text-sky-300 font-mono hover:underline cursor-pointer"
                          >
                            {shots.length}
                          </button>
                        ) : (
                          <span className="mp-faint">0</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenEntry(entry.id)}
                          className="text-sky-500 dark:text-sky-300 hover:underline font-medium cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create New Backtest Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center p-4">
          <div
            className="mp-backdrop-enter absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => !saving && setCreateOpen(false)}
          />
          <div className="mp-panel-enter relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl mp-surface border mp-border mp-shadow p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-3 border-b mp-border-subtle">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-500 dark:text-sky-300">
                  New Backtest Entry
                </p>
                <h2 className="text-lg font-semibold mp-text">Journal a backtest session</h2>
              </div>
              <button
                type="button"
                onClick={() => !saving && setCreateOpen(false)}
                className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl mp-red-bg mp-red text-xs">{formError}</div>
            )}

            {/* Backtest Date Range & Timeframe */}
            <div className="p-4 rounded-xl border border-sky-500/25 bg-sky-500/8 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-sky-600 dark:text-sky-300">Backtest from date *</span>
                <input
                  type="date"
                  value={btFromDate}
                  onChange={(e) => setBtFromDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-sky-500/30 mp-surface font-mono tabular-nums mp-text"
                />
              </label>
              <label className="space-y-1">
                <span className="mp-muted">To date (optional)</span>
                <input
                  type="date"
                  value={btToDate}
                  onChange={(e) => setBtToDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border mp-border mp-surface font-mono tabular-nums mp-text"
                />
              </label>
              <label className="space-y-1">
                <span className="mp-muted">Timeframe</span>
                <select
                  value={btTimeframe}
                  onChange={(e) => setBtTimeframe(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border mp-border mp-surface mp-text"
                >
                  {TIMEFRAMES.map((tf) => (
                    <option key={tf} value={tf}>{tf}</option>
                  ))}
                </select>
              </label>
            </div>

            {/* Title & Core Setup */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="mp-muted font-medium">Title (optional)</span>
                <input
                  value={btTitle}
                  onChange={(e) => setBtTitle(e.target.value)}
                  placeholder="e.g. London Open Sweep — June Replay"
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-input mp-text"
                />
              </label>

              <div className="space-y-1">
                <span className="mp-muted font-medium">Instrument</span>
                <InstrumentSelector value={btInstrument} onChange={setBtInstrument} />
              </div>

              <div className="space-y-1">
                <span className="mp-muted font-medium">Direction</span>
                <div className="grid grid-cols-2 p-0.5 rounded-xl mp-surface-2 border mp-border">
                  <button
                    type="button"
                    onClick={() => setBtDirection('Long')}
                    className={`py-1.5 rounded-lg font-medium cursor-pointer ${
                      btDirection === 'Long' ? 'mp-green-bg mp-green' : 'mp-muted'
                    }`}
                  >
                    Buy / Long
                  </button>
                  <button
                    type="button"
                    onClick={() => setBtDirection('Short')}
                    className={`py-1.5 rounded-lg font-medium cursor-pointer ${
                      btDirection === 'Short' ? 'mp-red-bg mp-red' : 'mp-muted'
                    }`}
                  >
                    Sell / Short
                  </button>
                </div>
              </div>

              <label className="space-y-1">
                <span className="mp-muted font-medium">Strategy</span>
                <input
                  list="bt-strategies-list"
                  value={btStrategy}
                  onChange={(e) => setBtStrategy(e.target.value)}
                  placeholder="Select or type strategy…"
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-input mp-text"
                />
                <datalist id="bt-strategies-list">
                  {strategies.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
              </label>

              <label className="space-y-1">
                <span className="mp-muted font-medium">Outcome</span>
                <select
                  value={btOutcome}
                  onChange={(e) => setBtOutcome(e.target.value as TradeOutcome)}
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-input mp-text"
                >
                  <option value="Win">Win</option>
                  <option value="Loss">Loss</option>
                  <option value="Breakeven">Breakeven</option>
                  <option value="Open">Open</option>
                  <option value="No Trade">No Trade</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="mp-muted font-medium">Achieved R</span>
                <input
                  type="number"
                  step="0.01"
                  value={btAchievedR}
                  onChange={(e) => setBtAchievedR(e.target.value)}
                  placeholder="e.g. 2.5 or -1"
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-input font-mono tabular-nums mp-text"
                />
              </label>

              <label className="space-y-1">
                <span className="mp-muted font-medium">Simulated P&amp;L ({currency})</span>
                <input
                  type="number"
                  step="0.01"
                  value={btPnL}
                  onChange={(e) => setBtPnL(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-input font-mono tabular-nums mp-text"
                />
              </label>
            </div>

            {/* Price levels */}
            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="mp-faint">Entry</span>
                <input
                  value={btEntryPrice}
                  onChange={(e) => setBtEntryPrice(e.target.value)}
                  placeholder="Price"
                  className="w-full px-3 py-1.5 rounded-lg border mp-border mp-input font-mono mp-text"
                />
              </label>
              <label className="space-y-1">
                <span className="mp-faint">Stop-loss</span>
                <input
                  value={btStopLoss}
                  onChange={(e) => setBtStopLoss(e.target.value)}
                  placeholder="Price"
                  className="w-full px-3 py-1.5 rounded-lg border mp-border mp-input font-mono mp-text"
                />
              </label>
              <label className="space-y-1">
                <span className="mp-faint">Take-profit</span>
                <input
                  value={btTakeProfit}
                  onChange={(e) => setBtTakeProfit(e.target.value)}
                  placeholder="Price"
                  className="w-full px-3 py-1.5 rounded-lg border mp-border mp-input font-mono mp-text"
                />
              </label>
            </div>

            {/* Screenshot Dropzone */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="mp-muted font-medium">Chart Screenshots</span>
                <span className="mp-faint">{pendingShots.length} attached</span>
              </div>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  addPendingFiles(e.dataTransfer.files);
                }}
                onClick={() => modalFileRef.current?.click()}
                className={`rounded-xl border border-dashed p-5 text-center cursor-pointer transition-colors ${
                  dragOver
                    ? 'border-sky-400 bg-sky-500/12'
                    : 'mp-border hover:border-sky-500/50 mp-surface-2/60'
                }`}
              >
                <input
                  ref={modalFileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => addPendingFiles(e.target.files)}
                />
                <Upload className="w-5 h-5 mx-auto mb-1.5 text-sky-500 dark:text-sky-300" />
                <p className="text-xs mp-text font-medium">Drop chart screenshots here or click to browse</p>
                <p className="text-[11px] mp-faint mt-0.5">PNG, JPG, WebP — saved securely to your cloud vault</p>
              </div>

              {pendingShots.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                  {pendingShots.map((shot) => (
                    <div key={shot.id} className="relative aspect-video rounded-lg overflow-hidden border mp-border group">
                      <img src={shot.previewUrl} alt={shot.file.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removePendingShot(shot.id);
                        }}
                        className="absolute top-1 right-1 p-1 rounded-md bg-black/70 text-white hover:bg-red-600 cursor-pointer"
                        aria-label="Remove screenshot"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reflection */}
            <label className="space-y-1.5 block text-xs">
              <span className="mp-muted font-medium">Backtest Notes &amp; Reflection</span>
              <textarea
                rows={4}
                value={btNotes}
                onChange={(e) => setBtNotes(e.target.value)}
                placeholder="What did you observe in replay? Would you take this setup live? Any rule refinements?"
                className="w-full px-3 py-2 rounded-xl border mp-border mp-input mp-text resize-y"
              />
            </label>

            {/* Footer */}
            <div className="pt-3 border-t mp-border-subtle flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-xl text-xs mp-muted hover:mp-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveBacktest(true)}
                className="px-4 py-2 rounded-xl text-xs font-medium border mp-border mp-surface-2 mp-text hover:opacity-85 cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save & Open Full Journal'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveBacktest(false)}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save Backtest'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[120] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label="Close lightbox"
          >
            <X className="w-5 h-5" />
          </button>

          {lightbox.items.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length } : null
                  );
                }}
                className="absolute left-4 p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                aria-label="Previous screenshot"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
                  );
                }}
                className="absolute right-4 p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                aria-label="Next screenshot"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div className="max-w-5xl max-h-[85vh] w-full flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <LightboxImage
              attachment={lightbox.items[lightbox.index]}
              urlCache={urlCache}
              onUrlLoaded={registerUrl}
            />
            <p className="text-xs text-white/75 font-mono">
              {lightbox.items[lightbox.index].name} ({lightbox.index + 1} / {lightbox.items.length})
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function LightboxImage({
  attachment,
  urlCache,
  onUrlLoaded,
}: {
  attachment: AttachmentMeta;
  urlCache: Record<string, string>;
  onUrlLoaded: (id: string, url: string) => void;
}) {
  const cached = urlCache[attachment.id];

  useEffect(() => {
    if (cached) return;
    let active = true;
    getMediaBlob(attachment.vaultKey)
      .then((blob) => {
        if (!active || !blob) return;
        onUrlLoaded(attachment.id, URL.createObjectURL(blob));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [attachment.id, attachment.vaultKey, cached, onUrlLoaded]);

  if (!cached) {
    return <div className="text-sm text-white/70 py-20">Loading screenshot…</div>;
  }

  return (
    <img
      src={cached}
      alt={attachment.name}
      className="max-h-[78vh] max-w-full rounded-xl object-contain shadow-2xl"
    />
  );
}
