import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Columns3,
  ArrowUpDown,
  X,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Mic,
  Paperclip,
  CheckCircle2,
  Circle,
  Brain,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { DisplayFormat, JournalEntry } from '../types/mindpip';
import { formatCurrency, getChecklistPercent, netRealised, todayISO } from '../lib/format';
import {
  computeTradeStats,
  formatMetricValue,
  getTradeValueForFormat,
  isClosedTrade,
} from '../lib/tradeAnalytics';

export interface TradesInitialFilter {
  tab?: 'day' | 'week' | 'all';
  date?: string;
  instrument?: string;
  strategy?: string;
}

interface TradesViewProps {
  initialFilter?: TradesInitialFilter | null;
  onFilterConsumed?: () => void;
  onOpenEntry: (id: string) => void;
}

type TradesTab = 'day' | 'week' | 'all';
type SortKey = 'date' | 'instrument' | 'direction' | 'outcome' | 'pnl' | 'r' | 'strategy' | 'execution';
type ColKey = 'date' | 'instrument' | 'direction' | 'account' | 'entry' | 'exit' | 'size' | 'result' | 'r' | 'strategy' | 'tags' | 'execution' | 'journal';

const ALL_COLUMNS: { key: ColKey; label: string; defaultVisible: boolean }[] = [
  { key: 'date', label: 'Date', defaultVisible: true },
  { key: 'instrument', label: 'Instrument', defaultVisible: true },
  { key: 'direction', label: 'Direction', defaultVisible: true },
  { key: 'account', label: 'Account', defaultVisible: true },
  { key: 'entry', label: 'Entry', defaultVisible: false },
  { key: 'exit', label: 'SL / TP', defaultVisible: false },
  { key: 'size', label: 'Size', defaultVisible: false },
  { key: 'result', label: 'Result', defaultVisible: true },
  { key: 'r', label: 'R-Multiple', defaultVisible: true },
  { key: 'strategy', label: 'Strategy', defaultVisible: true },
  { key: 'tags', label: 'Tags', defaultVisible: false },
  { key: 'execution', label: 'Execution', defaultVisible: true },
  { key: 'journal', label: 'Journal', defaultVisible: true },
];

const PAGE_SIZE = 15;

function shiftDateISO(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getMondayISO(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getJournalStatus(entry: JournalEntry): 'Complete' | 'Partial' | 'Draft' {
  const checks = [
    Boolean(entry.beforeTrade?.analysis?.trim() || entry.beforeTrade?.setupRationale?.trim()),
    Boolean(entry.duringTrade?.decisions?.trim() || entry.duringTrade?.emotionalChanges?.trim()),
    Boolean(entry.afterTrade?.lessons?.trim() || entry.afterTrade?.wentWell?.trim() || entry.reflection?.trim()),
  ];
  const score = checks.filter(Boolean).length;
  if (score === 3) return 'Complete';
  if (score >= 1) return 'Partial';
  return 'Draft';
}

export function TradesView({ initialFilter, onFilterConsumed, onOpenEntry }: TradesViewProps) {
  const { entries, checkIns, accountFilter, preferences } = useApp();
  const currency = preferences?.currency || 'USD';

  const [tab, setTab] = useState<TradesTab>('all');
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [weekStart, setWeekStart] = useState<string>(() => getMondayISO(todayISO()));
  const [search, setSearch] = useState('');
  const [instrumentFilter, setInstrumentFilter] = useState('All');
  const [strategyFilter, setStrategyFilter] = useState('All');
  const [outcomeFilter, setOutcomeFilter] = useState('All');
  const [directionFilter, setDirectionFilter] = useState('All');
  const [adherenceFilter, setAdherenceFilter] = useState('All');
  const [displayFormat, setDisplayFormat] = useState<DisplayFormat>('currency');

  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [colsOpen, setColsOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>(() => {
    const init = {} as Record<ColKey, boolean>;
    ALL_COLUMNS.forEach((c) => (init[c.key] = c.defaultVisible));
    return init;
  });

  const [expandedWeekDay, setExpandedWeekDay] = useState<string | null>(null);

  // Trade Detail Workspace modal
  const [activeTradeId, setActiveTradeId] = useState<string | null>(null);
  const [detailListOpen, setDetailListOpen] = useState(true);
  const [detailNoteTab, setDetailNoteTab] = useState<'before' | 'during' | 'after'>('before');

  useEffect(() => {
    if (!initialFilter) return;
    if (initialFilter.tab) setTab(initialFilter.tab);
    if (initialFilter.date) {
      setSelectedDate(initialFilter.date);
      setWeekStart(getMondayISO(initialFilter.date));
    }
    if (initialFilter.instrument) setInstrumentFilter(initialFilter.instrument);
    if (initialFilter.strategy) setStrategyFilter(initialFilter.strategy);
    setPage(1);
    onFilterConsumed?.();
  }, [initialFilter, onFilterConsumed]);

  // All trades respecting global Live / Demo / Combined scope (never mixes Backtest)
  const accountTrades = useMemo(
    () =>
      entries.filter((e) => {
        if (e.entryType !== 'trade') return false;
        if (e.accountType === 'Backtest') return false;
        if (accountFilter !== 'Combined' && e.accountType !== accountFilter) return false;
        return true;
      }),
    [entries, accountFilter]
  );

  const instruments = useMemo(
    () => Array.from(new Set(accountTrades.map((t) => t.instrument).filter(Boolean) as string[])).sort(),
    [accountTrades]
  );
  const strategies = useMemo(
    () => Array.from(new Set(accountTrades.map((t) => t.strategyName).filter(Boolean) as string[])).sort(),
    [accountTrades]
  );

  // Filtered + Sorted list for "All" tab
  const filteredAllTrades = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accountTrades.filter((t) => {
      if (instrumentFilter !== 'All' && (t.instrument || 'Unspecified') !== instrumentFilter) return false;
      if (strategyFilter !== 'All' && (t.strategyName || 'Untagged') !== strategyFilter) return false;
      if (outcomeFilter !== 'All' && (t.outcome || 'Open') !== outcomeFilter) return false;
      if (directionFilter !== 'All' && (t.direction || 'N/A') !== directionFilter) return false;
      if (adherenceFilter !== 'All' && (t.ruleAdherence || 'Unrated') !== adherenceFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.instrument || ''} ${t.strategyName || ''} ${(t.tags || []).join(' ')} ${t.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [accountTrades, search, instrumentFilter, strategyFilter, outcomeFilter, directionFilter, adherenceFilter]);

  const sortedAllTrades = useMemo(() => {
    const arr = [...filteredAllTrades];
    const mult = sortDir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      switch (sortKey) {
        case 'date':
          return `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`) * mult;
        case 'instrument':
          return (a.instrument || '').localeCompare(b.instrument || '') * mult;
        case 'direction':
          return (a.direction || '').localeCompare(b.direction || '') * mult;
        case 'outcome':
          return (a.outcome || '').localeCompare(b.outcome || '') * mult;
        case 'pnl':
          return (netRealised(a) - netRealised(b)) * mult;
        case 'r':
          return ((a.achievedR ?? -999) - (b.achievedR ?? -999)) * mult;
        case 'strategy':
          return (a.strategyName || '').localeCompare(b.strategyName || '') * mult;
        case 'execution':
          return (a.executionQuality || 'Z').localeCompare(b.executionQuality || 'Z') * mult;
      }
    });
    return arr;
  }, [filteredAllTrades, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedAllTrades.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedTrades = sortedAllTrades.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Day view derived data
  const dayTrades = useMemo(
    () =>
      accountTrades
        .filter((t) => t.date === selectedDate)
        .sort((a, b) => (a.time || '').localeCompare(b.time || '')),
    [accountTrades, selectedDate]
  );
  const dayClosed = useMemo(() => dayTrades.filter(isClosedTrade), [dayTrades]);
  const dayStats = useMemo(() => computeTradeStats(dayClosed, dayTrades, displayFormat), [dayClosed, dayTrades, displayFormat]);
  const dayCheckIns = useMemo(() => checkIns.filter((c) => c.date === selectedDate), [checkIns, selectedDate]);
  const dayReflections = useMemo(
    () => entries.filter((e) => e.date === selectedDate && e.entryType !== 'trade'),
    [entries, selectedDate]
  );

  // Week view derived data
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = shiftDateISO(weekStart, i);
      const trades = accountTrades.filter((t) => t.date === iso);
      const closed = trades.filter(isClosedTrade);
      const s = computeTradeStats(closed, trades, displayFormat);
      const d = new Date(`${iso}T00:00:00`);
      return {
        iso,
        shortLabel: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
        trades,
        closed,
        stats: s,
        value: displayFormat === 'currency' ? s.netPnL : (s.displayTotal ?? 0),
        moodCount: checkIns.filter((c) => c.date === iso).length,
      };
    });
  }, [weekStart, accountTrades, checkIns, displayFormat]);

  const weekTrades = useMemo(() => weekDays.flatMap((d) => d.trades), [weekDays]);
  const weekClosed = useMemo(() => weekDays.flatMap((d) => d.closed), [weekDays]);
  const weekStats = useMemo(() => computeTradeStats(weekClosed, weekTrades, displayFormat), [weekClosed, weekTrades, displayFormat]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'date' ? 'desc' : 'asc');
    }
  };

  // Active trade detail state
  const activeTrade = useMemo(
    () => entries.find((e) => e.id === activeTradeId) || null,
    [entries, activeTradeId]
  );
  const siblingDayTrades = useMemo(
    () =>
      activeTrade
        ? accountTrades
            .filter((t) => t.date === activeTrade.date)
            .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
        : [],
    [accountTrades, activeTrade]
  );

  const tooltipStyle = {
    backgroundColor: 'var(--mp-elevated)',
    border: '1px solid var(--mp-border)',
    borderRadius: '10px',
    fontSize: '12px',
    color: 'var(--mp-text)',
  };

  return (
    <div className="h-full overflow-y-auto mp-doodle-bg">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-5">
        {/* Header + Tab Switcher */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b mp-border-subtle">
          <div>
            <h1 className="text-xl font-semibold tracking-tight mp-text">Trades</h1>
            <p className="text-xs mp-muted mt-0.5">
              {accountFilter === 'Combined' ? 'Live + Demo' : `${accountFilter} account`} · {accountTrades.length}{' '}
              logged {accountTrades.length === 1 ? 'trade' : 'trades'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Day / Week / All segmented control */}
            <div className="flex items-center rounded-lg border mp-border mp-input p-0.5">
              {(['day', 'week', 'all'] as TradesTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    tab === t ? 'mp-green-bg mp-green' : 'mp-muted hover:mp-text'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Display format */}
            <div className="flex items-center rounded-lg border mp-border mp-input p-0.5">
              {(['currency', 'percent', 'r', 'pips', 'privacy'] as DisplayFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setDisplayFormat(f)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    displayFormat === f ? 'mp-green-bg mp-green' : 'mp-muted hover:mp-text'
                  }`}
                >
                  {f === 'currency' ? '$' : f === 'percent' ? '%' : f === 'r' ? 'R' : f === 'pips' ? 'Pips' : 'Hide'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── DAY VIEW ── */}
        {tab === 'day' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDate((d) => shiftDateISO(d, -1))}
                  className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text font-mono"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDate((d) => shiftDateISO(d, 1))}
                  className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                  aria-label="Next day"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayISO())}
                  className="px-2.5 py-1.5 text-[11px] rounded-lg mp-surface-2 mp-text hover:opacity-85 cursor-pointer"
                >
                  Today
                </button>
              </div>
              <p className="text-xs mp-muted font-medium">
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </div>

            {/* Daily KPI strip */}
            <section className="mp-surface border mp-border rounded-xl grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x mp-border-subtle">
              <div className="p-4">
                <p className="text-[11px] mp-faint">Daily Result</p>
                <p
                  className={`text-lg font-mono font-semibold tabular-nums mt-0.5 ${
                    displayFormat === 'privacy'
                      ? 'mp-text'
                      : dayStats.netPnL > 0
                        ? 'mp-green'
                        : dayStats.netPnL < 0
                          ? 'mp-red'
                          : 'mp-neutral'
                  }`}
                >
                  {formatMetricValue(dayStats.displayTotal, displayFormat, currency, { signed: true })}
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] mp-faint">Trades</p>
                <p className="text-lg font-mono font-semibold tabular-nums mp-text mt-0.5">{dayTrades.length}</p>
              </div>
              <div className="p-4">
                <p className="text-[11px] mp-faint">Win Rate</p>
                <p className="text-lg font-mono font-semibold tabular-nums mp-text mt-0.5">
                  {dayStats.winRate !== null ? `${dayStats.winRate.toFixed(0)}%` : '—'}
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] mp-faint">Checklist Avg</p>
                <p className="text-lg font-mono font-semibold tabular-nums mp-text mt-0.5">
                  {dayStats.avgChecklistPct !== null ? `${dayStats.avgChecklistPct}%` : '—'}
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] mp-faint">Rule Adherence</p>
                <p className="text-lg font-mono font-semibold tabular-nums mp-text mt-0.5">
                  {dayStats.ruleAdherencePct !== null ? `${dayStats.ruleAdherencePct}%` : '—'}
                </p>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Day Trade Bar Chart + Trade List */}
              <div className="lg:col-span-8 space-y-5">
                {dayClosed.length > 0 && displayFormat !== 'privacy' && (
                  <section className="mp-surface border mp-border rounded-xl p-5 space-y-3">
                    <h2 className="text-sm font-semibold mp-text">Trade-by-Trade Results</h2>
                    <div className="h-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={dayClosed.map((t, idx) => ({
                            name: t.instrument || `T${idx + 1}`,
                            value: getTradeValueForFormat(t, displayFormat) ?? 0,
                          }))}
                          margin={{ top: 8, right: 6, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-border-subtle)" vertical={false} />
                          <XAxis dataKey="name" tick={{ fill: 'var(--mp-text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} />
                          <ReferenceLine y={0} stroke="var(--mp-border)" />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36}>
                            {dayClosed.map((t) => (
                              <Cell
                                key={t.id}
                                fill={netRealised(t) >= 0 ? 'var(--mp-green)' : 'var(--mp-red)'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                )}

                <section className="mp-surface border mp-border rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b mp-border-subtle flex items-center justify-between">
                    <h2 className="text-sm font-semibold mp-text">Trades on {selectedDate}</h2>
                    <span className="text-[11px] mp-faint tabular-nums">{dayTrades.length} logged</span>
                  </div>
                  {dayTrades.length === 0 ? (
                    <p className="px-5 py-10 text-center text-xs mp-faint">No trades logged for this date.</p>
                  ) : (
                    <div className="divide-y mp-border-subtle">
                      {dayTrades.map((t) => {
                        const val = getTradeValueForFormat(t, displayFormat);
                        const pnl = netRealised(t);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setActiveTradeId(t.id);
                              setDetailNoteTab('before');
                            }}
                            className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:mp-surface-2/60 transition-colors text-left cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold mp-text">{t.instrument || 'Unspecified'}</span>
                                <span className={`text-[10px] font-mono ${t.direction === 'Long' ? 'mp-green' : t.direction === 'Short' ? 'mp-red' : 'mp-faint'}`}>
                                  {t.direction}
                                </span>
                                <span className="text-[10px] mp-faint">{t.accountType}</span>
                              </div>
                              <p className="text-[11px] mp-muted truncate mt-0.5">
                                {t.time ? `${t.time} · ` : ''}
                                {t.strategyName || t.title}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p
                                className={`text-xs font-mono font-semibold tabular-nums ${
                                  displayFormat === 'privacy'
                                    ? 'mp-text'
                                    : pnl > 0
                                      ? 'mp-green'
                                      : pnl < 0
                                        ? 'mp-red'
                                        : 'mp-neutral'
                                }`}
                              >
                                {isClosedTrade(t)
                                  ? formatMetricValue(val, displayFormat, currency, { signed: true })
                                  : t.outcome || 'Open'}
                              </p>
                              <p className="text-[10px] mp-faint tabular-nums">
                                {typeof t.achievedR === 'number' ? `${t.achievedR >= 0 ? '+' : ''}${t.achievedR.toFixed(2)}R` : t.executionQuality || 'Unrated'}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* Daily Psychology Check-ins & Reflections */}
              <div className="lg:col-span-4 space-y-5">
                <section className="mp-surface border mp-border rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Brain className="w-4 h-4 mp-green" />
                    <h2 className="text-sm font-semibold mp-text">Psychology Check-ins</h2>
                  </div>
                  {dayCheckIns.length === 0 ? (
                    <p className="text-xs mp-faint">No mood or readiness check-ins recorded on this date.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {dayCheckIns.map((c) => (
                        <div key={c.id} className="rounded-lg mp-elevated p-3 space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold mp-text capitalize">{c.emotionLabel || c.mood || 'Check-in'}</span>
                            <span className="font-mono text-[10px] mp-faint">{c.phase.replace('_', ' ')}</span>
                          </div>
                          {c.reflection && <p className="mp-muted leading-relaxed">{c.reflection}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="mp-surface border mp-border rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 mp-green" />
                    <h2 className="text-sm font-semibold mp-text">Notes &amp; Reflections</h2>
                  </div>
                  {dayReflections.length === 0 ? (
                    <p className="text-xs mp-faint">No standalone notes saved for this day.</p>
                  ) : (
                    <div className="space-y-2">
                      {dayReflections.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => onOpenEntry(r.id)}
                          className="w-full p-3 rounded-lg mp-elevated hover:mp-surface-2 text-left text-xs cursor-pointer transition-colors"
                        >
                          <p className="font-semibold mp-text truncate">{r.title || 'Untitled note'}</p>
                          <p className="mp-muted line-clamp-2 mt-0.5">{r.reflection || r.afterTrade?.lessons || 'Open to read'}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}

        {/* ── WEEK VIEW ── */}
        {tab === 'week' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWeekStart((w) => shiftDateISO(w, -7))}
                  className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                  aria-label="Previous week"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono mp-text px-2">
                  {weekStart} → {shiftDateISO(weekStart, 6)}
                </span>
                <button
                  type="button"
                  onClick={() => setWeekStart((w) => shiftDateISO(w, 7))}
                  className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                  aria-label="Next week"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStart(getMondayISO(todayISO()))}
                  className="px-2.5 py-1.5 text-[11px] rounded-lg mp-surface-2 mp-text hover:opacity-85 cursor-pointer"
                >
                  This week
                </button>
              </div>

              <div className="flex items-center gap-4 text-xs tabular-nums">
                <span className="mp-muted">
                  Week P&amp;L:{' '}
                  <strong className={`font-mono ${displayFormat === 'privacy' ? 'mp-text' : weekStats.netPnL >= 0 ? 'mp-green' : 'mp-red'}`}>
                    {formatMetricValue(weekStats.displayTotal, displayFormat, currency, { signed: true })}
                  </strong>
                </span>
                <span className="mp-muted">
                  Trades: <strong className="font-mono mp-text">{weekStats.totalClosed}</strong>
                </span>
                <span className="mp-muted">
                  Win%: <strong className="font-mono mp-text">{weekStats.winRate !== null ? `${weekStats.winRate.toFixed(0)}%` : '—'}</strong>
                </span>
              </div>
            </div>

            {/* 7 Daily Result Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {weekDays.map((d) => {
                const isPos = d.stats.netPnL > 0;
                const isNeg = d.stats.netPnL < 0;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.iso);
                      setTab('day');
                    }}
                    className={`rounded-xl border p-3 text-left transition-transform hover:-translate-y-0.5 cursor-pointer ${
                      isPos
                        ? 'mp-green-bg mp-green-border'
                        : isNeg
                          ? 'mp-red-bg mp-red-border'
                          : 'mp-surface mp-border'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mp-faint">
                      <span className="font-medium">{d.shortLabel}</span>
                      <span className="font-mono tabular-nums">{d.dayNum} {d.monthShort}</span>
                    </div>
                    <p
                      className={`text-sm font-mono font-semibold tabular-nums mt-2 ${
                        displayFormat === 'privacy'
                          ? 'mp-text'
                          : isPos
                            ? 'mp-green'
                            : isNeg
                              ? 'mp-red'
                              : 'mp-neutral'
                      }`}
                    >
                      {d.closed.length > 0
                        ? formatMetricValue(d.stats.displayTotal, displayFormat, currency, { signed: true })
                        : '—'}
                    </p>
                    <p className="text-[10px] mp-faint mt-1 tabular-nums">
                      {d.trades.length} {d.trades.length === 1 ? 'trade' : 'trades'}
                      {d.moodCount > 0 ? ` · ${d.moodCount} check-in` : ''}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Weekly P&L Chart */}
            {displayFormat !== 'privacy' && (
              <section className="mp-surface border mp-border rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold mp-text">Weekly Performance Chart</h2>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weekDays} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-border-subtle)" vertical={false} />
                      <XAxis dataKey="shortLabel" tick={{ fill: 'var(--mp-text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <ReferenceLine y={0} stroke="var(--mp-border)" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={38}>
                        {weekDays.map((d) => (
                          <Cell
                            key={d.iso}
                            fill={d.value >= 0 ? 'var(--mp-green)' : 'var(--mp-red)'}
                            fillOpacity={d.closed.length > 0 ? 0.9 : 0.14}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {/* Expandable Daily Breakdowns */}
            <section className="mp-surface border mp-border rounded-xl divide-y mp-border-subtle overflow-hidden">
              {weekDays.filter((d) => d.trades.length > 0).length === 0 ? (
                <p className="py-10 text-center text-xs mp-faint">No trades logged during this week.</p>
              ) : (
                weekDays
                  .filter((d) => d.trades.length > 0)
                  .map((d) => {
                    const expanded = expandedWeekDay === d.iso;
                    return (
                      <div key={d.iso}>
                        <button
                          type="button"
                          onClick={() => setExpandedWeekDay(expanded ? null : d.iso)}
                          className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:mp-surface-2/40 transition-colors cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-3">
                            {expanded ? <ChevronUp className="w-4 h-4 mp-muted" /> : <ChevronDown className="w-4 h-4 mp-muted" />}
                            <span className="text-xs font-semibold mp-text">{d.shortLabel}, {d.dayNum} {d.monthShort}</span>
                            <span className="text-[11px] mp-faint tabular-nums">{d.trades.length} trades</span>
                          </div>
                          <span
                            className={`text-xs font-mono font-semibold tabular-nums ${
                              displayFormat === 'privacy'
                                ? 'mp-text'
                                : d.stats.netPnL > 0
                                  ? 'mp-green'
                                  : d.stats.netPnL < 0
                                    ? 'mp-red'
                                    : 'mp-neutral'
                            }`}
                          >
                            {formatMetricValue(d.stats.displayTotal, displayFormat, currency, { signed: true })}
                          </span>
                        </button>
                        {expanded && (
                          <div className="px-5 pb-3 pt-1 space-y-1.5 bg-black/[0.015] dark:bg-white/[0.015]">
                            {d.trades.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setActiveTradeId(t.id)}
                                className="w-full px-3 py-2 rounded-lg mp-elevated hover:mp-surface-2 flex items-center justify-between text-xs cursor-pointer"
                              >
                                <span className="mp-text">
                                  <strong>{t.instrument || 'Unspecified'}</strong> · {t.direction} · {t.strategyName || t.title}
                                </span>
                                <span className={`font-mono tabular-nums ${netRealised(t) >= 0 ? 'mp-green' : 'mp-red'}`}>
                                  {formatMetricValue(getTradeValueForFormat(t, displayFormat), displayFormat, currency, { signed: true })}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </section>
          </div>
        )}

        {/* ── ALL TRADES TABLE VIEW ── */}
        {tab === 'all' && (
          <div className="space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 mp-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search instrument, strategy, tag, title…"
                  className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border mp-border mp-input mp-text"
                />
              </div>

              <select
                value={instrumentFilter}
                onChange={(e) => {
                  setInstrumentFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              >
                <option value="All">All instruments</option>
                {instruments.map((inst) => (
                  <option key={inst} value={inst}>{inst}</option>
                ))}
              </select>

              <select
                value={strategyFilter}
                onChange={(e) => {
                  setStrategyFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              >
                <option value="All">All strategies</option>
                {strategies.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={directionFilter}
                onChange={(e) => {
                  setDirectionFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              >
                <option value="All">All sides</option>
                <option value="Long">Long</option>
                <option value="Short">Short</option>
              </select>

              <select
                value={outcomeFilter}
                onChange={(e) => {
                  setOutcomeFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              >
                <option value="All">All outcomes</option>
                <option value="Win">Win</option>
                <option value="Loss">Loss</option>
                <option value="Breakeven">Breakeven</option>
                <option value="Open">Open</option>
              </select>

              <select
                value={adherenceFilter}
                onChange={(e) => {
                  setAdherenceFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              >
                <option value="All">All adherence</option>
                <option value="Followed">Followed</option>
                <option value="Minor Deviation">Minor Deviation</option>
                <option value="Rule Break">Rule Break</option>
              </select>

              {/* Column Toggle */}
              <div className="relative ml-auto">
                <button
                  type="button"
                  onClick={() => setColsOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border mp-border mp-input text-xs mp-muted hover:mp-text cursor-pointer whitespace-nowrap"
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>Columns</span>
                </button>
                {colsOpen && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setColsOpen(false)} />
                    <div className="mp-panel-enter absolute right-0 top-10 z-30 w-44 rounded-xl border mp-border mp-surface mp-shadow p-2 space-y-1">
                      {ALL_COLUMNS.map((c) => (
                        <label
                          key={c.key}
                          className="flex items-center gap-2 px-2 py-1.5 text-xs rounded-md hover:mp-surface-2 cursor-pointer mp-text"
                        >
                          <input
                            type="checkbox"
                            checked={visibleCols[c.key]}
                            onChange={() =>
                              setVisibleCols((prev) => ({ ...prev, [c.key]: !prev[c.key] }))
                            }
                            className="accent-emerald-600"
                          />
                          <span>{c.label}</span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Clean Table */}
            <section className="mp-surface border mp-border rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b mp-border-subtle mp-elevated">
                    <tr className="text-[10px] uppercase tracking-wider mp-faint">
                      {visibleCols.date && (
                        <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">
                          <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 cursor-pointer hover:mp-text">
                            Date <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      {visibleCols.instrument && (
                        <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">
                          <button type="button" onClick={() => toggleSort('instrument')} className="inline-flex items-center gap-1 cursor-pointer hover:mp-text">
                            Instrument <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      {visibleCols.direction && (
                        <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">
                          <button type="button" onClick={() => toggleSort('direction')} className="inline-flex items-center gap-1 cursor-pointer hover:mp-text">
                            Side <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      {visibleCols.account && <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Account</th>}
                      {visibleCols.entry && <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Entry</th>}
                      {visibleCols.exit && <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">SL / TP</th>}
                      {visibleCols.size && <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Size</th>}
                      {visibleCols.result && (
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                          <button type="button" onClick={() => toggleSort('pnl')} className="inline-flex items-center gap-1 cursor-pointer hover:mp-text">
                            Result <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      {visibleCols.r && (
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                          <button type="button" onClick={() => toggleSort('r')} className="inline-flex items-center gap-1 cursor-pointer hover:mp-text">
                            R-Mult <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      {visibleCols.strategy && (
                        <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">
                          <button type="button" onClick={() => toggleSort('strategy')} className="inline-flex items-center gap-1 cursor-pointer hover:mp-text">
                            Strategy <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      {visibleCols.tags && <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Tags</th>}
                      {visibleCols.execution && (
                        <th className="py-2.5 px-3 text-center font-medium whitespace-nowrap">
                          <button type="button" onClick={() => toggleSort('execution')} className="inline-flex items-center gap-1 cursor-pointer hover:mp-text">
                            Exec <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      {visibleCols.journal && <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Journal</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y mp-border-subtle">
                    {pagedTrades.length === 0 ? (
                      <tr>
                        <td colSpan={13} className="py-12 text-center text-xs mp-faint">
                          No trades match the current filters.
                        </td>
                      </tr>
                    ) : (
                      pagedTrades.map((t) => {
                        const pnl = netRealised(t);
                        const closed = isClosedTrade(t);
                        const jStatus = getJournalStatus(t);
                        return (
                          <tr
                            key={t.id}
                            onClick={() => {
                              setActiveTradeId(t.id);
                              setDetailNoteTab('before');
                            }}
                            className="hover:mp-surface-2/55 cursor-pointer transition-colors"
                          >
                            {visibleCols.date && (
                              <td className="py-2.5 px-4 font-mono mp-muted whitespace-nowrap tabular-nums">
                                {t.date}
                                {t.time ? <span className="mp-faint ml-1.5 text-[10px]">{t.time}</span> : null}
                              </td>
                            )}
                            {visibleCols.instrument && (
                              <td className="py-2.5 px-3 font-semibold mp-text whitespace-nowrap">
                                {t.instrument || '—'}
                              </td>
                            )}
                            {visibleCols.direction && (
                              <td className={`py-2.5 px-3 font-medium whitespace-nowrap ${t.direction === 'Long' ? 'mp-green' : t.direction === 'Short' ? 'mp-red' : 'mp-faint'}`}>
                                {t.direction || '—'}
                              </td>
                            )}
                            {visibleCols.account && (
                              <td className="py-2.5 px-3 mp-muted whitespace-nowrap">{t.accountType}</td>
                            )}
                            {visibleCols.entry && (
                              <td className="py-2.5 px-3 text-right font-mono mp-muted whitespace-nowrap tabular-nums">
                                {t.beforeTrade?.intendedEntry || '—'}
                              </td>
                            )}
                            {visibleCols.exit && (
                              <td className="py-2.5 px-3 text-right font-mono mp-faint whitespace-nowrap tabular-nums">
                                {t.beforeTrade?.stopLoss || '—'} / {t.beforeTrade?.takeProfit || '—'}
                              </td>
                            )}
                            {visibleCols.size && (
                              <td className="py-2.5 px-3 text-right font-mono mp-muted whitespace-nowrap tabular-nums">
                                {t.beforeTrade?.positionSize || '—'}
                              </td>
                            )}
                            {visibleCols.result && (
                              <td
                                className={`py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                                  displayFormat === 'privacy'
                                    ? 'mp-text'
                                    : !closed
                                      ? 'mp-faint'
                                      : pnl > 0
                                        ? 'mp-green'
                                        : pnl < 0
                                          ? 'mp-red'
                                          : 'mp-neutral'
                                }`}
                              >
                                {closed
                                  ? formatMetricValue(getTradeValueForFormat(t, displayFormat), displayFormat, currency, { signed: true })
                                  : t.outcome || 'Open'}
                              </td>
                            )}
                            {visibleCols.r && (
                              <td
                                className={`py-2.5 px-3 text-right font-mono whitespace-nowrap tabular-nums ${
                                  typeof t.achievedR !== 'number'
                                    ? 'mp-faint'
                                    : t.achievedR > 0
                                      ? 'mp-green'
                                      : t.achievedR < 0
                                        ? 'mp-red'
                                        : 'mp-neutral'
                                }`}
                              >
                                {typeof t.achievedR === 'number'
                                  ? `${t.achievedR >= 0 ? '+' : ''}${t.achievedR.toFixed(2)}R`
                                  : '—'}
                              </td>
                            )}
                            {visibleCols.strategy && (
                              <td className="py-2.5 px-3 mp-muted truncate max-w-[160px]">
                                {t.strategyName || '—'}
                              </td>
                            )}
                            {visibleCols.tags && (
                              <td className="py-2.5 px-3 mp-faint truncate max-w-[140px]">
                                {(t.tags || []).join(', ') || '—'}
                              </td>
                            )}
                            {visibleCols.execution && (
                              <td className="py-2.5 px-3 text-center font-mono font-semibold mp-text">
                                {t.executionQuality && t.executionQuality !== 'Unrated' ? t.executionQuality : '—'}
                              </td>
                            )}
                            {visibleCols.journal && (
                              <td className={`py-2.5 px-4 text-right whitespace-nowrap text-[11px] font-medium ${jStatus === 'Complete' ? 'mp-green' : jStatus === 'Partial' ? 'mp-muted' : 'mp-faint'}`}>
                                {jStatus}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-3 border-t mp-border-subtle flex items-center justify-between text-[11px] mp-muted">
                <span className="tabular-nums">
                  Showing {sortedAllTrades.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, sortedAllTrades.length)} of {sortedAllTrades.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-md border mp-border mp-input hover:mp-surface-2 disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <span className="font-mono px-1.5 tabular-nums">{safePage} / {totalPages}</span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-md border mp-border mp-input hover:mp-surface-2 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* ── TRADE DETAIL WORKSPACE (Split View Modal) ── */}
      {activeTrade && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-2 sm:p-5">
          <div className="mp-backdrop-enter absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setActiveTradeId(null)} />
          <div className="mp-panel-enter relative w-full max-w-5xl max-h-[90vh] rounded-2xl mp-surface border mp-border mp-shadow flex overflow-hidden">
            {/* Collapsible Left List of Same-Day Trades */}
            {detailListOpen && siblingDayTrades.length > 0 && (
              <aside className="hidden md:flex w-60 shrink-0 border-r mp-border mp-sidebar flex-col min-h-0">
                <div className="px-4 py-3 border-b mp-border-subtle flex items-center justify-between">
                  <span className="text-[11px] font-semibold mp-muted uppercase tracking-wider">
                    {activeTrade.date}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailListOpen(false)}
                    className="p-1 rounded mp-muted hover:mp-text cursor-pointer"
                    title="Collapse trade list"
                  >
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {siblingDayTrades.map((st) => {
                    const selected = st.id === activeTrade.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setActiveTradeId(st.id)}
                        className={`w-full px-3 py-2.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          selected ? 'mp-green-bg mp-green' : 'mp-text hover:mp-surface-2'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold truncate">{st.instrument || 'Unspecified'}</span>
                          <span className={`font-mono text-[11px] tabular-nums ${netRealised(st) >= 0 ? 'mp-green' : 'mp-red'}`}>
                            {isClosedTrade(st) ? formatCurrency(netRealised(st), currency) : st.outcome || 'Open'}
                          </span>
                        </div>
                        <p className="text-[10px] mp-faint mt-0.5 truncate">
                          {st.time || '—'} · {st.direction}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </aside>
            )}

            {/* Central Trade Workspace */}
            <div className="flex-1 flex flex-col min-w-0 max-h-[90vh]">
              {/* Top Bar */}
              <div className="px-5 py-3.5 border-b mp-border-subtle flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {!detailListOpen && (
                    <button
                      type="button"
                      onClick={() => setDetailListOpen(true)}
                      className="hidden md:inline-flex p-1.5 rounded-lg mp-surface-2 mp-muted hover:mp-text cursor-pointer"
                      title="Show day's trades"
                    >
                      <PanelLeftOpen className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold mp-text truncate">
                        {activeTrade.instrument || activeTrade.title}
                      </h2>
                      <span className={`text-xs font-medium ${activeTrade.direction === 'Long' ? 'mp-green' : activeTrade.direction === 'Short' ? 'mp-red' : 'mp-faint'}`}>
                        {activeTrade.direction}
                      </span>
                      <span className="text-[11px] mp-faint">{activeTrade.accountType}</span>
                    </div>
                    <p className="text-[11px] mp-muted truncate">
                      {activeTrade.date} {activeTrade.time ? `at ${activeTrade.time}` : ''} · {activeTrade.strategyName || 'No strategy tagged'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeTrade.id;
                      setActiveTradeId(null);
                      onOpenEntry(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold mp-green-deep hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Edit in Journal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTradeId(null)}
                    className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
                    aria-label="Close trade details"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Detail Body */}
              <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 space-y-5">
                  {/* Execution Summary Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-lg mp-elevated p-3">
                      <p className="text-[10px] mp-faint uppercase">Result</p>
                      <p className={`text-base font-mono font-semibold tabular-nums mt-0.5 ${netRealised(activeTrade) >= 0 ? 'mp-green' : 'mp-red'}`}>
                        {isClosedTrade(activeTrade)
                          ? formatCurrency(netRealised(activeTrade), currency)
                          : activeTrade.outcome || 'Open'}
                      </p>
                    </div>
                    <div className="rounded-lg mp-elevated p-3">
                      <p className="text-[10px] mp-faint uppercase">Achieved R</p>
                      <p className="text-base font-mono font-semibold tabular-nums mp-text mt-0.5">
                        {typeof activeTrade.achievedR === 'number'
                          ? `${activeTrade.achievedR >= 0 ? '+' : ''}${activeTrade.achievedR.toFixed(2)}R`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-lg mp-elevated p-3">
                      <p className="text-[10px] mp-faint uppercase">Entry / SL / TP</p>
                      <p className="text-xs font-mono mp-text mt-1 tabular-nums truncate">
                        {activeTrade.beforeTrade?.intendedEntry || '—'} / {activeTrade.beforeTrade?.stopLoss || '—'} / {activeTrade.beforeTrade?.takeProfit || '—'}
                      </p>
                    </div>
                    <div className="rounded-lg mp-elevated p-3">
                      <p className="text-[10px] mp-faint uppercase">Risk / Exec</p>
                      <p className="text-xs font-mono mp-text mt-1 tabular-nums">
                        {typeof activeTrade.riskPercent === 'number' ? `${activeTrade.riskPercent}%` : '—'} · Grade {activeTrade.executionQuality || 'Unrated'}
                      </p>
                    </div>
                  </div>

                  {/* Before / During / After Journal Notes Tabs */}
                  <div className="rounded-xl border mp-border overflow-hidden">
                    <div className="flex border-b mp-border-subtle mp-elevated px-2 pt-2 gap-1">
                      {(['before', 'during', 'after'] as const).map((nt) => (
                        <button
                          key={nt}
                          type="button"
                          onClick={() => setDetailNoteTab(nt)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-t-lg capitalize cursor-pointer transition-colors ${
                            detailNoteTab === nt
                              ? 'mp-surface mp-green border-t border-x mp-border -mb-px'
                              : 'mp-muted hover:mp-text'
                          }`}
                        >
                          {nt} trade
                        </button>
                      ))}
                    </div>
                    <div className="p-4 space-y-3 text-xs leading-relaxed">
                      {detailNoteTab === 'before' && (
                        <>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">Market Bias &amp; Setup</p>
                            <p className="mp-text">{activeTrade.beforeTrade?.marketBias || activeTrade.beforeTrade?.tradingSetup || 'Not recorded.'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">Analysis &amp; Rationale</p>
                            <p className="mp-muted whitespace-pre-wrap">{activeTrade.beforeTrade?.analysis || activeTrade.beforeTrade?.setupRationale || 'No pre-trade notes written.'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">Emotional State</p>
                            <p className="mp-text">{activeTrade.beforeTrade?.emotionalState || '—'}</p>
                          </div>
                        </>
                      )}
                      {detailNoteTab === 'during' && (
                        <>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">Decisions &amp; Adjustments</p>
                            <p className="mp-muted whitespace-pre-wrap">{activeTrade.duringTrade?.decisions || activeTrade.duringTrade?.adjustments || 'No during-trade notes written.'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">Urges &amp; Emotional Shifts</p>
                            <p className="mp-text">{activeTrade.duringTrade?.emotionalChanges || activeTrade.duringTrade?.urges || '—'}</p>
                          </div>
                        </>
                      )}
                      {detailNoteTab === 'after' && (
                        <>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">What Went Well</p>
                            <p className="mp-text whitespace-pre-wrap">{activeTrade.afterTrade?.wentWell || '—'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">What Went Wrong</p>
                            <p className="mp-text whitespace-pre-wrap">{activeTrade.afterTrade?.wentWrong || '—'}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase mp-faint mb-0.5">Key Lesson / Reflection</p>
                            <p className="mp-muted whitespace-pre-wrap">{activeTrade.afterTrade?.lessons || activeTrade.reflection || 'No post-trade reflection yet.'}</p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Contextual Panel */}
                <div className="lg:col-span-4 space-y-4 text-xs">
                  <div className="rounded-xl border mp-border p-4 space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider mp-faint">Execution Context</p>
                    <div className="flex justify-between">
                      <span className="mp-muted">Rule adherence</span>
                      <span className={`font-medium ${activeTrade.ruleAdherence === 'Followed' ? 'mp-green' : activeTrade.ruleAdherence === 'Rule Break' ? 'mp-red' : 'mp-text'}`}>
                        {activeTrade.ruleAdherence || 'Unrated'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="mp-muted">Planned R:R</span>
                      <span className="font-mono mp-text">{activeTrade.plannedRR ?? '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="mp-muted">Confidence</span>
                      <span className="font-mono mp-text">{activeTrade.confidence ? `${activeTrade.confidence}/10` : '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="mp-muted">Checklist</span>
                      <span className="font-mono mp-text">
                        {getChecklistPercent(activeTrade) !== null ? `${getChecklistPercent(activeTrade)}%` : '—'}
                      </span>
                    </div>
                    <div className="pt-2 border-t mp-border-subtle flex items-center gap-4 mp-muted">
                      <span className="inline-flex items-center gap-1">
                        <Mic className="w-3.5 h-3.5" /> {activeTrade.voiceNotesMeta?.length || 0} voice
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="w-3.5 h-3.5" /> {activeTrade.attachmentsMeta?.length || 0} files
                      </span>
                    </div>
                  </div>

                  {activeTrade.checklistSnapshot && activeTrade.checklistSnapshot.items.length > 0 && (
                    <div className="rounded-xl border mp-border p-4 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider mp-faint">
                        {activeTrade.checklistSnapshot.templateName}
                      </p>
                      <div className="space-y-1.5">
                        {activeTrade.checklistSnapshot.items.slice(0, 8).map((item) => (
                          <div key={item.id} className="flex items-start gap-2">
                            {item.checked ? (
                              <CheckCircle2 className="w-3.5 h-3.5 mp-green shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 mp-faint shrink-0 mt-0.5" />
                            )}
                            <span className={item.checked ? 'mp-text' : 'mp-muted'}>{item.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTrade.tags && activeTrade.tags.length > 0 && (
                    <div className="rounded-xl border mp-border p-4 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider mp-faint">Tags</p>
                      <p className="mp-muted leading-relaxed">{activeTrade.tags.join(' · ')}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
