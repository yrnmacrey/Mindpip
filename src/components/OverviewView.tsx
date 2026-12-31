import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import {
  Download,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  CalendarDays,
  Play,
  X,
  FlaskConical,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { AccountFilter, DisplayFormat, JournalEntry, NavSection } from '../types/mindpip';
import type { TradesInitialFilter } from './TradesView';
import { formatCurrency, netRealised, todayISO } from '../lib/format';
import {
  DATE_RANGE_OPTIONS,
  computeTradeStats,
  formatAxisValue,
  formatMetricValue,
  getEffectiveOutcome,
  getTradeValueForFormat,
  isClosedTrade,
  isInDateRange,
  type DateRangePreset,
} from '../lib/tradeAnalytics';

interface OverviewViewProps {
  onNavigate: (nav: NavSection) => void;
  onOpenEntry: (id: string) => void;
  onOpenTrades?: (filter?: TradesInitialFilter) => void;
}

type DashboardScope = 'All' | 'Live' | 'Demo' | 'Combined' | 'Backtest';
type BreakdownDimension = 'pair' | 'strategy' | 'weekday';
type CurveMode = 'cumulative' | 'daily' | 'trade';

const SCOPE_OPTIONS: { id: DashboardScope; label: string }[] = [
  { id: 'All', label: 'All journals' },
  { id: 'Live', label: 'Live' },
  { id: 'Demo', label: 'Demo' },
  { id: 'Combined', label: 'Live + Demo' },
  { id: 'Backtest', label: 'Backtest' },
];

const FORMAT_OPTIONS: { id: DisplayFormat; label: string }[] = [
  { id: 'currency', label: '$' },
  { id: 'r', label: 'R' },
  { id: 'percent', label: '%' },
  { id: 'pips', label: 'Pips' },
  { id: 'privacy', label: 'Hide' },
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function compactMoney(value: number, currency: string, format: DisplayFormat): string {
  if (format === 'privacy') return '••••';
  const sym = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency === 'JPY' ? '¥' : '$';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 100000) return `${sign}${sym}${(abs / 1000).toFixed(0)}k`;
  if (abs >= 1000) return `${sign}${sym}${(abs / 1000).toFixed(abs >= 10000 ? 1 : 2)}k`;
  if (abs === 0) return `${sym}0`;
  return `${sign}${sym}${abs.toFixed(abs < 100 && abs % 1 !== 0 ? 1 : 0)}`;
}

function shortDateLabel(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export function OverviewView({ onNavigate, onOpenEntry, onOpenTrades }: OverviewViewProps) {
  const { entries, checkIns, calendarDays, accountFilter, setAccountFilter, preferences, theme } = useApp();
  const currency = preferences?.currency || 'USD';
  const isLight = theme === 'light';

  const [scope, setScope] = useState<DashboardScope>('All');
  const [dateRange, setDateRange] = useState<DateRangePreset>('all');
  const [instrumentFilter, setInstrumentFilter] = useState('All');
  const [strategyFilter, setStrategyFilter] = useState('All');
  const [displayFormat, setDisplayFormat] = useState<DisplayFormat>('currency');
  const [curveMode, setCurveMode] = useState<CurveMode>('cumulative');
  const [breakdownDim, setBreakdownDim] = useState<BreakdownDimension>('pair');
  const [leftTab, setLeftTab] = useState<'all' | 'trades' | 'open'>('all');
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);

  const userPickedScopeRef = useRef(false);
  const autoJumpedCalRef = useRef(false);
  const prevAccountFilterRef = useRef<AccountFilter>(accountFilter);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  // Live counts per scope so users immediately see where their journaled entries live
  const scopeCounts = useMemo(() => {
    let live = 0;
    let demo = 0;
    let backtest = 0;
    for (const e of entries) {
      if (e.accountType === 'Backtest') backtest++;
      else if (e.accountType === 'Live') live++;
      else demo++;
    }
    return {
      All: entries.length,
      Live: live,
      Demo: demo,
      Combined: live + demo,
      Backtest: backtest,
    };
  }, [entries]);

  // Keep Overview synced when the user clicks the global top-bar account selector
  useEffect(() => {
    if (prevAccountFilterRef.current !== accountFilter) {
      prevAccountFilterRef.current = accountFilter;
      userPickedScopeRef.current = true;
      setScope(accountFilter);
      setSelectedCalDate(null);
    }
  }, [accountFilter]);

  // On initial data load, stay on the user's journals instead of landing on an empty tab
  useEffect(() => {
    if (userPickedScopeRef.current || entries.length === 0) return;
    if (scopeCounts.Live > 0 && scopeCounts.Demo === 0 && scopeCounts.Backtest === 0) {
      setScope('Live');
    } else if (scopeCounts.Demo > 0 && scopeCounts.Live === 0 && scopeCounts.Backtest === 0) {
      setScope('Demo');
    } else if (scopeCounts.Backtest > 0 && scopeCounts.Live === 0 && scopeCounts.Demo === 0) {
      setScope('Backtest');
    } else {
      setScope('All');
    }
  }, [entries.length, scopeCounts.Live, scopeCounts.Demo, scopeCounts.Backtest]);

  const handleSelectScope = (next: DashboardScope) => {
    userPickedScopeRef.current = true;
    autoJumpedCalRef.current = false;
    setScope(next);
    if (next !== 'Backtest' && next !== 'All') {
      prevAccountFilterRef.current = next as AccountFilter;
      setAccountFilter(next as AccountFilter);
    }
    setSelectedCalDate(null);
  };

  // Backtest never leaks into Live, Demo, or Live + Demo; "All" shows every journaled record
  const modeEntries = useMemo(() => {
    return entries.filter((e) => {
      if (scope === 'All') return true;
      if (scope === 'Backtest') return e.accountType === 'Backtest';
      if (e.accountType === 'Backtest') return false;
      if (scope === 'Combined') return true;
      return e.accountType === scope;
    });
  }, [entries, scope]);

  const getEntryDate = (e: JournalEntry): string =>
    e.accountType === 'Backtest' ? e.backtestFromDate || e.date : e.date;

  const instruments = useMemo(
    () => Array.from(new Set(modeEntries.map((e) => e.instrument).filter(Boolean) as string[])).sort(),
    [modeEntries]
  );

  const strategies = useMemo(
    () => Array.from(new Set(modeEntries.map((e) => e.strategyName).filter(Boolean) as string[])).sort(),
    [modeEntries]
  );

  const scopedEntries = useMemo(() => {
    return modeEntries.filter((e) => {
      const d = getEntryDate(e);
      if (dateRange !== 'all') {
        if (e.accountType === 'Backtest') {
          if (!isInDateRange(e.date, dateRange) && !isInDateRange(d, dateRange)) return false;
        } else if (!isInDateRange(d, dateRange)) {
          return false;
        }
      }
      if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) return false;
      if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) return false;
      return true;
    });
  }, [modeEntries, dateRange, instrumentFilter, strategyFilter]);

  const scopedTrades = useMemo(
    () => scopedEntries.filter((e) => e.entryType === 'trade'),
    [scopedEntries]
  );
  const nonTradeCount = scopedEntries.length - scopedTrades.length;

  const closedTrades = useMemo(() => scopedTrades.filter(isClosedTrade), [scopedTrades]);
  const openTrades = useMemo(
    () =>
      scopedTrades
        .filter((t) => getEffectiveOutcome(t) === 'Open')
        .sort((a, b) => getEntryDate(b).localeCompare(getEntryDate(a)) || (b.time || '').localeCompare(a.time || ''))
        .slice(0, 12),
    [scopedTrades]
  );
  const recentTrades = useMemo(
    () =>
      [...scopedTrades]
        .sort((a, b) => getEntryDate(b).localeCompare(getEntryDate(a)) || (b.time || '').localeCompare(a.time || ''))
        .slice(0, 12),
    [scopedTrades]
  );
  const recentJournaled = useMemo(
    () =>
      [...scopedEntries]
        .sort((a, b) => getEntryDate(b).localeCompare(getEntryDate(a)) || (b.time || '').localeCompare(a.time || ''))
        .slice(0, 12),
    [scopedEntries]
  );

  // Reflect every journal artifact logged by the user (notes, voice recordings, screenshots, checklists)
  const journalArtifacts = useMemo(() => {
    let notes = 0;
    let voice = 0;
    let shots = 0;
    let checklistsDone = 0;
    for (const e of scopedEntries) {
      if (e.entryType !== 'trade') notes++;
      voice += e.voiceNotesMeta?.length || 0;
      shots += e.attachmentsMeta?.length || 0;
      if (e.checklistSnapshot?.items?.some((i) => i.checked)) checklistsDone++;
    }
    return { notes, voice, shots, checklistsDone };
  }, [scopedEntries]);

  // Pass trades normalized to their effective date so streaks & max DD match the curve chart
  const closedTradesForStats = useMemo(
    () =>
      closedTrades.map((t) =>
        t.accountType === 'Backtest' && t.backtestFromDate
          ? { ...t, date: t.backtestFromDate }
          : t
      ),
    [closedTrades]
  );

  const stats = useMemo(
    () => computeTradeStats(closedTradesForStats, scopedTrades, displayFormat),
    [closedTradesForStats, scopedTrades, displayFormat]
  );

  // Day-by-day aggregation for charts, Day Win %, Best/Worst Day, and Drawdown
  const dailySummary = useMemo(() => {
    const map = new Map<string, { pnl: number; value: number; trades: number; wins: number; losses: number }>();
    for (const t of closedTrades) {
      const key = getEntryDate(t);
      if (!key) continue;
      const metricVal =
        displayFormat === 'privacy'
          ? netRealised(t)
          : getTradeValueForFormat(t, displayFormat);
      const cur = map.get(key) || { pnl: 0, value: 0, trades: 0, wins: 0, losses: 0 };
      cur.pnl += netRealised(t);
      cur.value += metricVal ?? 0;
      cur.trades += 1;
      const effOutcome = getEffectiveOutcome(t);
      if (effOutcome === 'Win') cur.wins += 1;
      if (effOutcome === 'Loss') cur.losses += 1;
      map.set(key, cur);
    }

    const sortedKeys = Array.from(map.keys()).sort();
    let winDays = 0;
    let lossDays = 0;
    let flatDays = 0;
    let cumulative = 0;
    let peak = 0;
    let peakDate = '';
    let bestDay: { key: string; value: number } | null = null;
    let worstDay: { key: string; value: number } | null = null;

    const series: {
      key: string;
      label: string;
      value: number;
      cumulative: number;
      drawdown: number;
      trades: number;
      wins: number;
      losses: number;
    }[] = [];

    for (const key of sortedKeys) {
      const d = map.get(key)!;
      if (d.pnl > 0) winDays++;
      else if (d.pnl < 0) lossDays++;
      else flatDays++;

      cumulative += d.value;
      if (cumulative >= peak) {
        peak = cumulative;
        peakDate = key;
      }
      const drawdown = cumulative - peak; // <= 0 for underwater chart

      if (bestDay === null || d.value > bestDay.value) bestDay = { key, value: d.value };
      if (worstDay === null || d.value < worstDay.value) worstDay = { key, value: d.value };

      series.push({
        key,
        label: shortDateLabel(key),
        value: Number(d.value.toFixed(2)),
        cumulative: Number(cumulative.toFixed(2)),
        drawdown: Number(drawdown.toFixed(2)),
        trades: d.trades,
        wins: d.wins,
        losses: d.losses,
      });
    }

    const totalDays = winDays + lossDays + flatDays;
    const currentDd = series.length > 0 ? series[series.length - 1].drawdown : 0;

    return {
      series,
      winDays,
      lossDays,
      flatDays,
      totalDays,
      dayWinPct: totalDays > 0 ? (winDays / totalDays) * 100 : null,
      peak,
      peakDate,
      currentDd,
      bestDay,
      worstDay,
    };
  }, [closedTrades, scope, displayFormat]);

  // Trade-by-trade curve for inspecting individual execution progression
  const tradeSeries = useMemo(() => {
    const sorted = [...closedTrades].sort(
      (a, b) =>
        `${getEntryDate(a)} ${a.time || ''}`.localeCompare(`${getEntryDate(b)} ${b.time || ''}`)
    );
    let running = 0;
    return sorted.map((t, idx) => {
      const raw =
        displayFormat === 'privacy'
          ? netRealised(t)
          : (getTradeValueForFormat(t, displayFormat) ?? 0);
      running += raw;
      return {
        key: t.id,
        label: `#${idx + 1}`,
        date: getEntryDate(t),
        instrument: t.instrument || '—',
        value: Number(raw.toFixed(2)),
        cumulative: Number(running.toFixed(2)),
        trades: 1,
      };
    });
  }, [closedTrades, scope, displayFormat]);

  const activeCurveSeries: {
    key: string;
    label: string;
    value: number;
    cumulative: number;
    trades: number;
    instrument?: string;
  }[] = curveMode === 'trade' ? tradeSeries : dailySummary.series;

  // Dynamic split gradient offset so green fills above 0 and coral fills below 0
  const zeroOffset = useMemo(() => {
    if (activeCurveSeries.length === 0) return 0.5;
    const vals = activeCurveSeries.map((p) => p.cumulative);
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    if (max <= 0) return 0;
    if (min >= 0) return 1;
    return max / (max - min);
  }, [activeCurveSeries]);

  // Profit / Loss Anatomy comparative rows
  const pnlAnatomy = useMemo(() => {
    const grossP = stats.grossProfit;
    const grossL = stats.grossLoss;
    const avgW = stats.avgWin ?? 0;
    const avgL = Math.abs(stats.avgLoss ?? 0);
    const maxW = stats.largestWin ?? 0;
    const maxL = Math.abs(stats.largestLoss ?? 0);
    const profitMargin = grossP > 0 ? (stats.netPnL / grossP) * 100 : null;
    return {
      grossP,
      grossL,
      grossMax: Math.max(grossP, grossL, 1),
      avgW,
      avgL,
      avgMax: Math.max(avgW, avgL, 1),
      maxW,
      maxL,
      extremeMax: Math.max(maxW, maxL, 1),
      profitMargin,
    };
  }, [stats]);

  // P&L breakdown by Pair / Strategy / Weekday
  const breakdownRows = useMemo(() => {
    const map = new Map<string, { name: string; net: number; trades: number; wins: number; losses: number }>();

    for (const t of closedTrades) {
      let bucket = 'Unlabeled';
      if (breakdownDim === 'pair') {
        bucket = (t.instrument || 'Unlabeled').trim() || 'Unlabeled';
      } else if (breakdownDim === 'strategy') {
        bucket = (t.strategyName || 'No strategy').trim() || 'No strategy';
      } else {
        const dStr = getEntryDate(t);
        const parts = dStr.split('-').map(Number);
        if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
          const dow = new Date(parts[0], parts[1] - 1, parts[2]).getDay();
          bucket = WEEKDAY_NAMES[dow];
        }
      }
      const val =
        displayFormat === 'privacy'
          ? netRealised(t)
          : (getTradeValueForFormat(t, displayFormat) ?? 0);
      const cur = map.get(bucket) || { name: bucket, net: 0, trades: 0, wins: 0, losses: 0 };
      cur.net += val;
      cur.trades += 1;
      const effOutcome = getEffectiveOutcome(t);
      if (effOutcome === 'Win') cur.wins += 1;
      if (effOutcome === 'Loss') cur.losses += 1;
      map.set(bucket, cur);
    }

    const rows = Array.from(map.values()).map((r) => ({
      ...r,
      net: Number(r.net.toFixed(2)),
      winRate: r.trades > 0 ? Math.round((r.wins / r.trades) * 100) : 0,
    }));

    if (breakdownDim === 'weekday') {
      const order = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      return rows.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    }

    return rows.sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 6);
  }, [closedTrades, breakdownDim, scope, displayFormat]);

  // TradeMind Score (0–100) + 6-axis Radar from REAL user data
  const scoreData = useMemo(() => {
    const winPctScore = stats.winRate ?? 0;
    const pfScore =
      stats.profitFactor !== null
        ? clamp((stats.profitFactor / 3) * 100, 0, 100)
        : stats.grossProfit > 0
          ? 100
          : 0;
    const avgRatio =
      stats.avgWin !== null && stats.avgLoss !== null && stats.avgLoss !== 0
        ? Math.abs(stats.avgWin / stats.avgLoss)
        : null;
    const avgWLScore = avgRatio !== null ? clamp((avgRatio / 2.5) * 100, 0, 100) : 0;
    const adherenceScore = stats.ruleAdherencePct ?? stats.avgChecklistPct ?? 0;
    const recoveryScore =
      stats.recoveryFactor !== null
        ? clamp((stats.recoveryFactor / 3.5) * 100, 0, 100)
        : stats.netPnL > 0
          ? 85
          : 0;
    const consistencyScore = dailySummary.dayWinPct ?? 0;

    const axes = [
      { metric: 'Win %', value: Math.round(winPctScore) },
      { metric: 'Profit Factor', value: Math.round(pfScore) },
      { metric: 'Avg W/L', value: Math.round(avgWLScore) },
      { metric: 'Discipline', value: Math.round(adherenceScore) },
      { metric: 'Recovery', value: Math.round(recoveryScore) },
      { metric: 'Consistency', value: Math.round(consistencyScore) },
    ];

    const hasData = stats.totalClosed > 0;
    const overall = hasData
      ? Math.round(axes.reduce((sum, a) => sum + a.value, 0) / axes.length)
      : 0;

    const tierLabel = !hasData
      ? 'No data'
      : overall >= 72
        ? 'Strong'
        : overall >= 48
          ? 'Building'
          : 'Needs focus';
    const tierClass = !hasData
      ? 'mp-faint'
      : overall >= 72
        ? 'mp-green'
        : overall >= 48
          ? 'text-amber-600 dark:text-amber-400'
          : 'mp-red';

    return { axes, overall, tierLabel, tierClass, hasData, avgRatio };
  }, [stats, dailySummary.dayWinPct]);

  // 12-week × 7-day Habit Consistency Heatmap (fits 100% width with zero overflow)
  const heatmapData = useMemo(() => {
    const scoreByDay = new Map<string, number>();
    const bump = (iso: string, amt: number) => {
      if (!iso) return;
      scoreByDay.set(iso, (scoreByDay.get(iso) || 0) + amt);
    };

    for (const e of modeEntries) {
      bump(e.date, e.entryType === 'trade' ? 1.5 : 1);
      if (e.checklistSnapshot?.items?.some((i) => i.checked)) bump(e.date, 0.8);
      if (e.reflection && e.reflection.trim().length > 15) bump(e.date, 0.8);
    }
    for (const c of checkIns) {
      bump(c.date, 1);
    }
    for (const d of calendarDays) {
      if (d.status !== 'did_not_trade') bump(d.date, 0.8);
    }

    const weeks = 12;
    const end = new Date();
    end.setHours(0, 0, 0, 0);
    const endDow = end.getDay();
    const start = new Date(end);
    start.setDate(end.getDate() - (weeks * 7 - 1) - (6 - endDow));

    const cols: { monthLabel: string; days: { iso: string; level: number; score: number }[] }[] = [];
    let lastMonth = -1;
    let activeDaysIn12W = 0;

    for (let w = 0; w < weeks; w++) {
      const days: { iso: string; level: number; score: number }[] = [];
      let monthLabel = '';
      for (let r = 0; r < 7; r++) {
        const d = new Date(start);
        d.setDate(start.getDate() + w * 7 + r);
        const iso = toISODate(d);
        if (r === 0 && d.getMonth() !== lastMonth) {
          monthLabel = d.toLocaleDateString('en-US', { month: 'short' });
          lastMonth = d.getMonth();
        }
        const s = scoreByDay.get(iso) || 0;
        const level = d > end ? -1 : s === 0 ? 0 : s < 1.5 ? 1 : s < 3 ? 2 : s < 4.5 ? 3 : 4;
        if (level > 0) activeDaysIn12W++;
        days.push({ iso, level, score: s });
      }
      cols.push({ monthLabel, days });
    }

    const today = todayISO();
    const todayEntries = entries.filter((e) => e.date === today);
    const todayCheckIns = checkIns.filter((c) => c.date === today);
    const checks = [
      todayEntries.length > 0,
      todayCheckIns.length > 0,
      todayEntries.some((e) => Boolean(e.checklistSnapshot?.items?.some((i) => i.checked))),
      todayEntries.some((e) => e.ruleAdherence === 'Followed'),
      todayEntries.some((e) => Boolean(e.reflection && e.reflection.trim().length > 10)),
      todayEntries.some((e) => (e.attachmentsMeta?.length || 0) > 0 || (e.voiceNotesMeta?.length || 0) > 0),
    ];
    const todayScore = checks.filter(Boolean).length;

    return { cols, todayScore, totalChecks: checks.length, activeDaysIn12W };
  }, [modeEntries, entries, checkIns, calendarDays]);

  // Monthly P&L & Journal Calendar (Sun–Sat + Weekly Summary Rail)
  const calDataByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        pnl: number;
        trades: number;
        openTrades: number;
        wins: number;
        losses: number;
        entries: JournalEntry[];
        hasNote: boolean;
      }
    >();
    for (const e of modeEntries) {
      const key = getEntryDate(e);
      if (!key) continue;
      if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) continue;
      if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) continue;
      const cur = map.get(key) || {
        pnl: 0,
        trades: 0,
        openTrades: 0,
        wins: 0,
        losses: 0,
        entries: [],
        hasNote: false,
      };
      cur.entries.push(e);
      if (e.entryType !== 'trade' || Boolean(e.reflection?.trim())) cur.hasNote = true;
      if (e.entryType === 'trade') {
        if (isClosedTrade(e)) {
          const effOutcome = getEffectiveOutcome(e);
          cur.pnl += netRealised(e);
          cur.trades += 1;
          if (effOutcome === 'Win') cur.wins += 1;
          if (effOutcome === 'Loss') cur.losses += 1;
        } else if (getEffectiveOutcome(e) === 'Open') {
          cur.openTrades += 1;
        }
      }
      map.set(key, cur);
    }
    return map;
  }, [modeEntries, instrumentFilter, strategyFilter]);

  const calendarWeeks = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const startOffset = first.getDay();
    const today = todayISO();
    const weeks: {
      weekNum: number;
      cells: ({
        day: number;
        iso: string;
        isToday: boolean;
        data?: {
          pnl: number;
          trades: number;
          openTrades: number;
          wins: number;
          losses: number;
          entries: JournalEntry[];
          hasNote: boolean;
        };
      } | null)[];
      weekPnL: number;
      activeDays: number;
      weekTrades: number;
      weekEntries: number;
    }[] = [];

    let curDay = 1;
    let weekNum = 1;
    while (curDay <= totalDays) {
      const cells: ({
        day: number;
        iso: string;
        isToday: boolean;
        data?: {
          pnl: number;
          trades: number;
          openTrades: number;
          wins: number;
          losses: number;
          entries: JournalEntry[];
          hasNote: boolean;
        };
      } | null)[] = [];
      let weekPnL = 0;
      let activeDays = 0;
      let weekTrades = 0;
      let weekEntries = 0;

      for (let col = 0; col < 7; col++) {
        if ((weekNum === 1 && col < startOffset) || curDay > totalDays) {
          cells.push(null);
        } else {
          const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(curDay).padStart(2, '0')}`;
          const data = calDataByDate.get(iso);
          if (data && data.entries.length > 0) {
            weekEntries += data.entries.length;
          }
          if (data && data.trades > 0) {
            weekPnL += data.pnl;
            activeDays += 1;
            weekTrades += data.trades;
          }
          cells.push({ day: curDay, iso, isToday: iso === today, data });
          curDay++;
        }
      }
      weeks.push({ weekNum, cells, weekPnL, activeDays, weekTrades, weekEntries });
      weekNum++;
    }
    return weeks;
  }, [calYear, calMonth, calDataByDate]);

  const monthStats = useMemo(() => {
    let pnl = 0;
    let days = 0;
    let trades = 0;
    let wins = 0;
    let totalEntries = 0;
    for (const w of calendarWeeks) {
      pnl += w.weekPnL;
      days += w.activeDays;
      trades += w.weekTrades;
      totalEntries += w.weekEntries;
      for (const c of w.cells) {
        if (c?.data) wins += c.data.wins;
      }
    }
    return {
      pnl,
      days,
      trades,
      totalEntries,
      winPct: trades > 0 ? Math.round((wins / trades) * 100) : null,
    };
  }, [calendarWeeks]);

  const monthTitle = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const stepMonth = (delta: number) => {
    autoJumpedCalRef.current = true;
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setSelectedCalDate(null);
  };

  const jumpToThisMonth = () => {
    autoJumpedCalRef.current = true;
    const t = new Date();
    setCalYear(t.getFullYear());
    setCalMonth(t.getMonth());
    setSelectedCalDate(null);
  };

  const handleJumpLatestEntryMonth = () => {
    const dates = modeEntries
      .map((e) => getEntryDate(e))
      .filter(Boolean)
      .sort()
      .reverse();
    if (!dates[0]) return;
    const [y, m] = dates[0].split('-').map(Number);
    if (y && m) {
      setCalYear(y);
      setCalMonth(m - 1);
      setSelectedCalDate(null);
    }
  };

  // Gently land the calendar on the latest journaled month if the current month has nothing yet
  useEffect(() => {
    if (autoJumpedCalRef.current || modeEntries.length === 0) return;
    if (monthStats.totalEntries > 0) {
      autoJumpedCalRef.current = true;
      return;
    }
    const dates = modeEntries
      .map((e) => getEntryDate(e))
      .filter(Boolean)
      .sort()
      .reverse();
    if (!dates[0]) return;
    const [y, m] = dates[0].split('-').map(Number);
    if (y && m && (y !== calYear || m - 1 !== calMonth)) {
      autoJumpedCalRef.current = true;
      setCalYear(y);
      setCalMonth(m - 1);
    }
  }, [modeEntries, monthStats.totalEntries, calYear, calMonth]);

  const handleExportCsv = () => {
    const header = ['Date', 'Account', 'Symbol', 'Direction', 'Strategy', 'Outcome', 'NetPnL', 'R', 'Title'];
    const rows = closedTrades.map((t) => [
      getEntryDate(t),
      t.accountType,
      t.instrument || '',
      t.direction || '',
      t.strategyName || '',
      t.outcome || '',
      netRealised(t).toFixed(2),
      typeof t.achievedR === 'number' ? t.achievedR.toFixed(2) : '',
      `"${(t.title || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trademind-${scope.toLowerCase()}-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Visual geometry math
  const grossSum = stats.grossProfit + stats.grossLoss;
  const pfWinPct = grossSum > 0 ? stats.grossProfit / grossSum : 0;
  const donutCircumference = 2 * Math.PI * 17;

  const winRatio = stats.winRate !== null ? clamp(stats.winRate / 100, 0, 1) : 0;
  const semiLength = Math.PI * 24;

  const avgWinVal = stats.avgWin ?? 0;
  const avgLossVal = Math.abs(stats.avgLoss ?? 0);
  const avgSum = avgWinVal + avgLossVal;
  const avgWinShare = avgSum > 0 ? (avgWinVal / avgSum) * 100 : 50;

  const selectedDayEntries = selectedCalDate ? calDataByDate.get(selectedCalDate)?.entries || [] : [];
  const selectedDayStats = selectedCalDate ? calDataByDate.get(selectedCalDate) : undefined;

  const isBacktest = scope === 'Backtest';
  const positiveHex = isBacktest ? '#10b981' : '#3fb374';
  const negativeHex = '#e06663';
  const radarHex = isBacktest ? '#0ea5e9' : '#3fb374';
  const gridStroke = isLight ? 'rgba(18,22,20,0.07)' : 'rgba(255,255,255,0.055)';
  const axisInk = isLight ? '#66716a' : '#7b877f';

  const tooltipStyle = {
    backgroundColor: isLight ? '#ffffff' : '#151a17',
    border: `1px solid ${isLight ? '#dde2df' : '#2c342f'}`,
    borderRadius: '10px',
    fontSize: '11.5px',
    color: isLight ? '#151916' : '#F4F6F4',
    boxShadow: isLight ? '0 8px 24px rgba(15,23,20,0.08)' : '0 10px 28px rgba(0,0,0,0.35)',
    padding: '8px 10px',
  };

  const heatmapColor = (level: number) => {
    if (level < 0) return 'transparent';
    if (level === 0) return isLight ? '#ecefec' : '#1e2521';
    if (level === 1) return isLight ? '#bfe5cf' : '#1d4531';
    if (level === 2) return isLight ? '#81cb9f' : '#266847';
    if (level === 3) return isLight ? '#48b176' : '#318c5d';
    return isLight ? '#1f7b4c' : '#3fb374';
  };

  const dayWinBarTotal = dailySummary.totalDays || 1;
  const displayMaxDd =
    displayFormat === 'privacy'
      ? '••••'
      : stats.maxDrawdownDisplay !== null && stats.maxDrawdownDisplay > 0
        ? formatMetricValue(-stats.maxDrawdownDisplay, displayFormat, currency)
        : stats.maxDrawdown > 0
          ? formatCurrency(-stats.maxDrawdown, currency)
          : '—';

  return (
    <div className="h-full overflow-y-auto mp-doodle-bg">
      <div className="max-w-[1460px] mx-auto px-4 md:px-6 lg:px-7 py-5 space-y-4">
        {/* ── Top Command Header & Session Mode Switcher ── */}
        <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 border-b mp-border-subtle">
          <div className="flex flex-wrap items-center gap-4 min-w-0">
            <div className="min-w-0">
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] mp-text leading-none">
                Dashboard
              </h1>
              <p className="text-[11.5px] mp-muted mt-1.5 tabular-nums flex flex-wrap items-center gap-x-1.5">
                <span>
                  {scope === 'All'
                    ? 'All journals'
                    : scope === 'Backtest'
                      ? 'Backtest replay'
                      : scope === 'Combined'
                        ? 'Live + Demo combined'
                        : `${scope} account`}
                </span>
                <span aria-hidden="true" className="mp-faint">·</span>
                <span>
                  {scopedEntries.length} {scopedEntries.length === 1 ? 'journal' : 'journals'}
                </span>
                <span aria-hidden="true" className="mp-faint">·</span>
                <span>
                  {stats.totalClosed} closed {stats.totalClosed === 1 ? 'trade' : 'trades'}
                </span>
                {stats.totalOpen > 0 && (
                  <>
                    <span aria-hidden="true" className="mp-faint">·</span>
                    <span>{stats.totalOpen} open</span>
                  </>
                )}
                {nonTradeCount > 0 && (
                  <>
                    <span aria-hidden="true" className="mp-faint">·</span>
                    <span>{nonTradeCount} {nonTradeCount === 1 ? 'note' : 'notes'}</span>
                  </>
                )}
              </p>
            </div>

            {/* Session Mode Switcher with live journal counts */}
            <div
              role="tablist"
              aria-label="Trading mode"
              className="inline-flex items-center flex-wrap p-1 rounded-xl mp-surface border mp-border gap-0.5"
            >
              {SCOPE_OPTIONS.map((opt) => {
                const active = scope === opt.id;
                const bt = opt.id === 'Backtest';
                const count = scopeCounts[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectScope(opt.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? bt
                          ? 'bg-sky-500/18 text-sky-600 dark:text-sky-300'
                          : isLight
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-500/20 text-emerald-300'
                        : 'mp-muted hover:mp-text'
                    }`}
                  >
                    {bt && <FlaskConical className="w-3 h-3 shrink-0" />}
                    <span>{opt.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        active ? 'opacity-85' : 'mp-faint'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
              aria-label="Date range"
              className="h-9 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
            >
              {DATE_RANGE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>

            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              aria-label="Filter pair"
              className="h-9 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
            >
              <option value="All">All pairs</option>
              {instruments.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>

            <select
              value={strategyFilter}
              onChange={(e) => setStrategyFilter(e.target.value)}
              aria-label="Filter strategy"
              className="h-9 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
            >
              <option value="All">All strategies</option>
              {strategies.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <div className="hidden sm:inline-flex items-center p-0.5 h-9 rounded-lg border mp-border mp-input">
              {FORMAT_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDisplayFormat(f.id)}
                  className={`px-2 h-7 text-[11px] font-mono rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    displayFormat === f.id
                      ? 'mp-surface mp-text font-semibold'
                      : 'mp-faint hover:mp-text'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border mp-border mp-surface text-xs font-medium mp-muted hover:mp-text cursor-pointer whitespace-nowrap shrink-0"
              title="Export filtered trades as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Export</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(isBacktest ? 'backtest' : 'journal')}
              className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0 ${
                isBacktest ? 'bg-sky-500 text-slate-950' : 'mp-green-deep'
              }`}
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{isBacktest ? 'Log backtest' : 'Start my day'}</span>
            </button>
          </div>
        </header>

        {/* ── Row 1: 5 Equal-Height Precision KPI Cards ── */}
        <section
          aria-label="Key performance metrics"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-stretch"
        >
          {/* 1. Net P&L */}
          <div className="mp-surface border mp-border rounded-xl p-4 flex flex-col justify-between gap-2.5 min-h-[108px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium mp-muted">
                {isBacktest ? 'Simulated net' : 'Net P&L'}
              </span>
              <span className="text-[11px] font-mono tabular-nums mp-faint">
                {stats.totalClosed} trades
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p
                className={`text-[24px] leading-none font-mono font-semibold tabular-nums tracking-[-0.025em] truncate ${
                  stats.totalClosed === 0
                    ? 'mp-text'
                    : stats.netPnL > 0
                      ? 'mp-green'
                      : stats.netPnL < 0
                        ? 'mp-red'
                        : 'mp-text'
                }`}
              >
                {displayFormat === 'privacy'
                  ? '••••'
                  : formatMetricValue(stats.displayTotal, displayFormat, currency, { signed: true })}
              </p>
              {stats.totalClosed > 0 && (
                stats.netPnL >= 0 ? (
                  <ArrowUpRight className="w-4 h-4 mp-green shrink-0" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 mp-red shrink-0" />
                )
              )}
            </div>
            <p className="text-[11px] mp-faint font-mono tabular-nums">
              Expectancy{' '}
              {displayFormat === 'privacy'
                ? '••••'
                : formatMetricValue(stats.expectancy, 'currency', currency, { signed: true })}
            </p>
          </div>

          {/* 2. Profit Factor + Donut Ring */}
          <div className="mp-surface border mp-border rounded-xl p-4 flex items-center justify-between gap-3 min-h-[108px]">
            <div className="flex flex-col justify-between h-full min-w-0 gap-2">
              <span className="text-[11.5px] font-medium mp-muted">Profit factor</span>
              <p className="text-[24px] leading-none font-mono font-semibold tabular-nums tracking-[-0.025em] mp-text">
                {stats.profitFactor !== null
                  ? stats.profitFactor.toFixed(2)
                  : stats.grossProfit > 0
                    ? '∞'
                    : '—'}
              </p>
              <p className="text-[11px] mp-faint font-mono tabular-nums truncate">
                <span className="mp-green">{compactMoney(stats.grossProfit, currency, displayFormat)}</span>
                {' / '}
                <span className="mp-red">{compactMoney(-stats.grossLoss, currency, displayFormat)}</span>
              </p>
            </div>
            <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
              <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90" aria-hidden="true">
                <circle
                  cx="24"
                  cy="24"
                  r="17"
                  fill="none"
                  stroke={grossSum > 0 ? negativeHex : isLight ? '#e5e9e6' : '#252d28'}
                  strokeWidth="5"
                  strokeOpacity={grossSum > 0 ? 0.78 : 1}
                />
                {grossSum > 0 && (
                  <circle
                    cx="24"
                    cy="24"
                    r="17"
                    fill="none"
                    stroke={positiveHex}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={`${donutCircumference * pfWinPct} ${donutCircumference}`}
                  />
                )}
              </svg>
              <span className="absolute text-[9.5px] font-mono font-semibold tabular-nums mp-muted">
                {grossSum > 0 ? `${Math.round(pfWinPct * 100)}%` : '—'}
              </span>
            </div>
          </div>

          {/* 3. Day Win % + Clean Outcome Bar */}
          <div className="mp-surface border mp-border rounded-xl p-4 flex flex-col justify-between gap-2 min-h-[108px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium mp-muted">Day win rate</span>
              <span className="text-[11px] font-mono tabular-nums mp-faint">
                {dailySummary.totalDays}d
              </span>
            </div>
            <p className="text-[24px] leading-none font-mono font-semibold tabular-nums tracking-[-0.025em] mp-text">
              {dailySummary.dayWinPct !== null ? `${dailySummary.dayWinPct.toFixed(1)}%` : '—'}
            </p>
            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full overflow-hidden flex mp-surface-2">
                {dailySummary.totalDays > 0 && (
                  <>
                    <div
                      style={{
                        width: `${(dailySummary.winDays / dayWinBarTotal) * 100}%`,
                        backgroundColor: positiveHex,
                      }}
                    />
                    <div
                      style={{
                        width: `${(dailySummary.flatDays / dayWinBarTotal) * 100}%`,
                        backgroundColor: isLight ? '#cbd5d0' : '#47534c',
                      }}
                    />
                    <div
                      style={{
                        width: `${(dailySummary.lossDays / dayWinBarTotal) * 100}%`,
                        backgroundColor: negativeHex,
                      }}
                    />
                  </>
                )}
              </div>
              <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums mp-faint">
                <span><span className="mp-green font-semibold">{dailySummary.winDays}</span> W</span>
                <span><span className="mp-muted font-semibold">{dailySummary.flatDays}</span> BE</span>
                <span><span className="mp-red font-semibold">{dailySummary.lossDays}</span> L</span>
              </div>
            </div>
          </div>

          {/* 4. Trade Win % + Semicircle Gauge */}
          <div className="mp-surface border mp-border rounded-xl p-4 flex items-center justify-between gap-2 min-h-[108px]">
            <div className="flex flex-col justify-between h-full min-w-0 gap-2">
              <span className="text-[11.5px] font-medium mp-muted">Trade win rate</span>
              <p className="text-[24px] leading-none font-mono font-semibold tabular-nums tracking-[-0.025em] mp-text">
                {stats.winRate !== null ? `${stats.winRate.toFixed(1)}%` : '—'}
              </p>
              <p className="text-[11px] font-mono tabular-nums mp-faint">
                {stats.wins}W · {stats.breakeven}BE · {stats.losses}L
              </p>
            </div>
            <div className="flex flex-col items-center shrink-0">
              <svg width="62" height="36" viewBox="0 0 62 36" aria-hidden="true">
                <path
                  d="M 7 31 A 24 24 0 0 1 55 31"
                  fill="none"
                  stroke={isLight ? '#e5e9e6' : '#252d28'}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                {stats.totalClosed > 0 && (
                  <path
                    d="M 7 31 A 24 24 0 0 1 55 31"
                    fill="none"
                    stroke={winRatio >= 0.5 ? positiveHex : winRatio >= 0.35 ? '#d99a1e' : negativeHex}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={`${semiLength * winRatio} ${semiLength}`}
                  />
                )}
              </svg>
              <div className="flex items-center justify-between w-12 text-[9.5px] font-mono tabular-nums -mt-1">
                <span className="mp-green">{stats.wins}</span>
                <span className="mp-red">{stats.losses}</span>
              </div>
            </div>
          </div>

          {/* 5. Avg Win / Loss Ratio */}
          <div className="mp-surface border mp-border rounded-xl p-4 flex flex-col justify-between gap-2 min-h-[108px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium mp-muted">Avg win / loss</span>
              <span className="text-[11px] font-mono tabular-nums mp-faint">payoff</span>
            </div>
            <p className="text-[24px] leading-none font-mono font-semibold tabular-nums tracking-[-0.025em] mp-text">
              {scoreData.avgRatio !== null ? scoreData.avgRatio.toFixed(2) : '—'}
            </p>
            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full overflow-hidden flex mp-surface-2">
                <div
                  className="h-full"
                  style={{ width: `${avgSum > 0 ? avgWinShare : 0}%`, backgroundColor: positiveHex }}
                />
                <div
                  className="h-full"
                  style={{ width: `${avgSum > 0 ? 100 - avgWinShare : 0}%`, backgroundColor: negativeHex }}
                />
              </div>
              <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums">
                <span className="mp-green">{compactMoney(avgWinVal, currency, displayFormat)}</span>
                <span className="mp-red">{compactMoney(-avgLossVal, currency, displayFormat)}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Row 2: Dominant Equity Curve & Progress (8 cols) + TradeMind Score Radar (4 cols) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* TradeMind Score Radar (4 cols) */}
          <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 flex flex-col justify-between min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold mp-text tracking-[-0.01em]">TradeMind Score</h2>
                <p className="text-[11.5px] mp-faint mt-0.5">Balance of edge and discipline</p>
              </div>
              <span className={`text-[11.5px] font-semibold ${scoreData.tierClass} whitespace-nowrap`}>
                {scoreData.tierLabel}
              </span>
            </div>

            <div className="h-[220px] w-full my-1">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={scoreData.axes} outerRadius="68%" margin={{ top: 10, right: 24, bottom: 10, left: 24 }}>
                  <PolarGrid stroke={isLight ? 'rgba(20,24,22,0.1)' : 'rgba(255,255,255,0.1)'} />
                  <PolarAngleAxis
                    dataKey="metric"
                    tick={{ fill: axisInk, fontSize: 10.5 }}
                  />
                  <Radar
                    dataKey="value"
                    stroke={radarHex}
                    strokeWidth={2}
                    fill={radarHex}
                    fillOpacity={0.22}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: unknown) => [`${Number(val)} / 100`, 'Score']}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5 pt-3 border-t mp-border-subtle">
              <div className="flex items-baseline justify-between">
                <span className="text-[11.5px] mp-muted">Composite score</span>
                <div className="flex items-baseline gap-1 font-mono tabular-nums">
                  <span className="text-[26px] leading-none font-semibold mp-text">
                    {scoreData.hasData ? scoreData.overall : '—'}
                  </span>
                  {scoreData.hasData && <span className="text-[11px] mp-faint">/ 100</span>}
                </div>
              </div>
              <div
                className="relative h-2 w-full rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #e06663 0%, #e0a629 48%, #3fb374 100%)',
                }}
              >
                {scoreData.hasData && (
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#151916] shadow-sm"
                    style={{ left: `${clamp(scoreData.overall, 2, 98)}%` }}
                  />
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1.5 text-[11px]">
                <div>
                  <span className="mp-faint block">Avg R</span>
                  <span className={`font-mono font-semibold tabular-nums ${stats.avgR !== null && stats.avgR < 0 ? 'mp-red' : 'mp-text'}`}>
                    {stats.avgR !== null ? `${stats.avgR >= 0 ? '+' : ''}${stats.avgR.toFixed(2)}R` : '—'}
                  </span>
                </div>
                <div>
                  <span className="mp-faint block">Adherence</span>
                  <span className="font-mono font-semibold tabular-nums mp-text">
                    {stats.ruleAdherencePct !== null ? `${stats.ruleAdherencePct}%` : '—'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="mp-faint block">Best streak</span>
                  <span className="font-mono font-semibold tabular-nums mp-green">
                    {stats.maxConsecutiveWins > 0 ? `${stats.maxConsecutiveWins}W` : '—'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Dominant Progress & Equity Curve (8 cols) */}
          <section className="lg:col-span-8 mp-surface border mp-border rounded-xl p-5 flex flex-col justify-between min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b mp-border-subtle">
              <div>
                <h2 className="text-[14px] font-semibold mp-text tracking-[-0.01em]">
                  {curveMode === 'cumulative'
                    ? isBacktest
                      ? 'Cumulative Backtest Curve'
                      : 'Cumulative Net P&L'
                    : curveMode === 'daily'
                      ? 'Daily Profit & Loss'
                      : 'Trade-by-Trade Progression'}
                </h2>
                <p className="text-[11.5px] mp-faint mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2">
                  <span>
                    Peak{' '}
                    <span className="font-mono mp-text">
                      {activeCurveSeries.length > 0
                        ? formatMetricValue(dailySummary.peak, displayFormat, currency, { signed: true })
                        : '—'}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Best day{' '}
                    <span className="font-mono mp-green">
                      {dailySummary.bestDay
                        ? formatMetricValue(dailySummary.bestDay.value, displayFormat, currency, { signed: true })
                        : '—'}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Worst day{' '}
                    <span className="font-mono mp-red">
                      {dailySummary.worstDay
                        ? formatMetricValue(dailySummary.worstDay.value, displayFormat, currency, { signed: true })
                        : '—'}
                    </span>
                  </span>
                </p>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-lg mp-surface-2 border mp-border self-start shrink-0">
                {(
                  [
                    { id: 'cumulative', label: 'Cumulative' },
                    { id: 'daily', label: 'Daily' },
                    { id: 'trade', label: 'By trade' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCurveMode(m.id)}
                    className={`px-2.5 py-1 text-[11px] rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      curveMode === m.id
                        ? 'mp-surface mp-text font-semibold'
                        : 'mp-muted hover:mp-text'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[275px] w-full pt-3">
              {activeCurveSeries.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-2.5 text-center">
                  <p className="text-sm font-medium mp-text">No closed trades in this period yet</p>
                  <p className="text-xs mp-faint max-w-xs">
                    Log closed {isBacktest ? 'backtest' : scope.toLowerCase()} trades to visualize your profit and loss progression here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate(isBacktest ? 'backtest' : 'journal')}
                    className="mt-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold mp-green-deep cursor-pointer"
                  >
                    {isBacktest ? 'Log first backtest' : 'Log first trade'}
                  </button>
                </div>
              ) : curveMode === 'daily' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailySummary.series} margin={{ top: 10, right: 12, left: -4, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: axisInk, fontSize: 10.5 }} axisLine={false} tickLine={false} minTickGap={18} />
                    <YAxis
                      tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                      tick={{ fill: axisInk, fontSize: 10.5 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <ReferenceLine y={0} stroke={axisInk} strokeOpacity={0.45} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      cursor={{ fill: isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)' }}
                      formatter={(val: unknown, _name: unknown, item: { payload?: { trades?: number; wins?: number; losses?: number } }) => [
                        `${formatMetricValue(Number(val), displayFormat, currency, { signed: true })} (${item?.payload?.trades ?? 0} trades)`,
                        'Daily Net',
                      ]}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={28}>
                      {dailySummary.series.map((pt) => (
                        <Cell key={pt.key} fill={pt.value >= 0 ? positiveHex : negativeHex} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activeCurveSeries} margin={{ top: 10, right: 12, left: -4, bottom: 2 }}>
                    <defs>
                      <linearGradient id="tmEquitySplitFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset={0} stopColor={positiveHex} stopOpacity={0.32} />
                        <stop offset={zeroOffset} stopColor={positiveHex} stopOpacity={0.04} />
                        <stop offset={zeroOffset} stopColor={negativeHex} stopOpacity={0.04} />
                        <stop offset={1} stopColor={negativeHex} stopOpacity={0.32} />
                      </linearGradient>
                      <linearGradient id="tmEquitySplitStroke" x1="0" y1="0" x2="0" y2="1">
                        <stop offset={zeroOffset} stopColor={positiveHex} />
                        <stop offset={zeroOffset} stopColor={negativeHex} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: axisInk, fontSize: 10.5 }} axisLine={false} tickLine={false} minTickGap={22} />
                    <YAxis
                      tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                      tick={{ fill: axisInk, fontSize: 10.5 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <ReferenceLine y={0} stroke={axisInk} strokeOpacity={0.45} strokeDasharray="3 3" />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown, name: unknown, item: { payload?: { value?: number; instrument?: string; trades?: number } }) => {
                        if (name === 'cumulative') {
                          const extra =
                            curveMode === 'trade' && item?.payload?.instrument
                              ? ` · ${item.payload.instrument} (${formatMetricValue(item.payload.value ?? 0, displayFormat, currency, { signed: true })})`
                              : ` (${item?.payload?.trades ?? 0} ${item?.payload?.trades === 1 ? 'trade' : 'trades'})`;
                          return [
                            `${formatMetricValue(Number(val), displayFormat, currency, { signed: true })}${extra}`,
                            'Cumulative',
                          ];
                        }
                        return [String(val), String(name)];
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulative"
                      stroke="url(#tmEquitySplitStroke)"
                      strokeWidth={2.25}
                      fill="url(#tmEquitySplitFill)"
                      dot={activeCurveSeries.length <= 24 ? { r: 2.5, fill: isLight ? '#151916' : '#F4F6F4', strokeWidth: 0 } : false}
                      activeDot={{ r: 4.5, strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>

        {/* ── Row 3: Profit & Loss Analysis Trio ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* 1. Profit vs Loss Anatomy (4 cols) */}
          <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 flex flex-col justify-between gap-4 min-w-0">
            <div>
              <h2 className="text-[14px] font-semibold mp-text tracking-[-0.01em]">Profit &amp; Loss Breakdown</h2>
              <p className="text-[11.5px] mp-faint mt-0.5">Comparing winning gains against losing costs</p>
            </div>

            <div className="space-y-4">
              {/* Gross Profit vs Loss */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                  <span className="mp-muted">Gross profit vs loss</span>
                  <span className="font-mono">
                    <span className="mp-green font-semibold">{compactMoney(pnlAnatomy.grossP, currency, displayFormat)}</span>
                    <span className="mp-faint"> / </span>
                    <span className="mp-red font-semibold">{compactMoney(-pnlAnatomy.grossL, currency, displayFormat)}</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 h-2.5">
                  <div className="rounded-l-full overflow-hidden mp-surface-2 flex justify-end">
                    <div
                      className="h-full rounded-l-full"
                      style={{
                        width: `${stats.totalClosed > 0 ? (pnlAnatomy.grossP / pnlAnatomy.grossMax) * 100 : 0}%`,
                        backgroundColor: positiveHex,
                      }}
                    />
                  </div>
                  <div className="rounded-r-full overflow-hidden mp-surface-2 flex justify-start">
                    <div
                      className="h-full rounded-r-full"
                      style={{
                        width: `${stats.totalClosed > 0 ? (pnlAnatomy.grossL / pnlAnatomy.grossMax) * 100 : 0}%`,
                        backgroundColor: negativeHex,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Avg Win vs Avg Loss */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                  <span className="mp-muted">Average win vs loss</span>
                  <span className="font-mono">
                    <span className="mp-green font-semibold">{compactMoney(pnlAnatomy.avgW, currency, displayFormat)}</span>
                    <span className="mp-faint"> / </span>
                    <span className="mp-red font-semibold">{compactMoney(-pnlAnatomy.avgL, currency, displayFormat)}</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 h-2.5">
                  <div className="rounded-l-full overflow-hidden mp-surface-2 flex justify-end">
                    <div
                      className="h-full rounded-l-full"
                      style={{
                        width: `${stats.totalClosed > 0 ? (pnlAnatomy.avgW / pnlAnatomy.avgMax) * 100 : 0}%`,
                        backgroundColor: positiveHex,
                      }}
                    />
                  </div>
                  <div className="rounded-r-full overflow-hidden mp-surface-2 flex justify-start">
                    <div
                      className="h-full rounded-r-full"
                      style={{
                        width: `${stats.totalClosed > 0 ? (pnlAnatomy.avgL / pnlAnatomy.avgMax) * 100 : 0}%`,
                        backgroundColor: negativeHex,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Largest Win vs Largest Loss */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                  <span className="mp-muted">Largest win vs loss</span>
                  <span className="font-mono">
                    <span className="mp-green font-semibold">{compactMoney(pnlAnatomy.maxW, currency, displayFormat)}</span>
                    <span className="mp-faint"> / </span>
                    <span className="mp-red font-semibold">{compactMoney(-pnlAnatomy.maxL, currency, displayFormat)}</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 h-2.5">
                  <div className="rounded-l-full overflow-hidden mp-surface-2 flex justify-end">
                    <div
                      className="h-full rounded-l-full"
                      style={{
                        width: `${stats.totalClosed > 0 ? (pnlAnatomy.maxW / pnlAnatomy.extremeMax) * 100 : 0}%`,
                        backgroundColor: positiveHex,
                      }}
                    />
                  </div>
                  <div className="rounded-r-full overflow-hidden mp-surface-2 flex justify-start">
                    <div
                      className="h-full rounded-r-full"
                      style={{
                        width: `${stats.totalClosed > 0 ? (pnlAnatomy.maxL / pnlAnatomy.extremeMax) * 100 : 0}%`,
                        backgroundColor: negativeHex,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t mp-border-subtle text-[11px]">
              <div>
                <span className="mp-faint block">Retained</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    pnlAnatomy.profitMargin !== null && pnlAnatomy.profitMargin < 0 ? 'mp-red' : 'mp-text'
                  }`}
                >
                  {pnlAnatomy.profitMargin !== null ? `${pnlAnatomy.profitMargin.toFixed(0)}%` : '—'}
                </span>
              </div>
              <div>
                <span className="mp-faint block">Max win run</span>
                <span className="font-mono font-semibold tabular-nums mp-green">
                  {stats.maxConsecutiveWins > 0 ? `${stats.maxConsecutiveWins}` : '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="mp-faint block">Max loss run</span>
                <span className="font-mono font-semibold tabular-nums mp-red">
                  {stats.maxConsecutiveLosses > 0 ? `${stats.maxConsecutiveLosses}` : '—'}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Drawdown Depth Curve (4 cols) */}
          <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold mp-text tracking-[-0.01em]">Drawdown Curve</h2>
                <p className="text-[11.5px] mp-faint mt-0.5">Peak-to-trough depth over time</p>
              </div>
              <span className="text-[12px] font-mono font-semibold tabular-nums mp-red">
                {displayMaxDd}
              </span>
            </div>

            <div className="h-[175px] w-full">
              {dailySummary.series.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs mp-faint text-center">
                  No equity swings recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySummary.series} margin={{ top: 6, right: 8, left: -6, bottom: 2 }}>
                    <defs>
                      <linearGradient id="tmDrawdownFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={negativeHex} stopOpacity={0.04} />
                        <stop offset="100%" stopColor={negativeHex} stopOpacity={0.34} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: axisInk, fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={22} />
                    <YAxis
                      tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                      tick={{ fill: axisInk, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      domain={['auto', 0]}
                    />
                    <ReferenceLine y={0} stroke={axisInk} strokeOpacity={0.5} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown) => [
                        formatMetricValue(Number(val), displayFormat, currency),
                        'Drawdown',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="drawdown"
                      stroke={negativeHex}
                      strokeWidth={2}
                      fill="url(#tmDrawdownFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t mp-border-subtle text-[11px]">
              <div>
                <span className="mp-faint block">Current DD</span>
                <span className={`font-mono font-semibold tabular-nums ${dailySummary.currentDd < 0 ? 'mp-red' : 'mp-green'}`}>
                  {dailySummary.series.length === 0
                    ? '—'
                    : dailySummary.currentDd === 0
                      ? 'At peak'
                      : formatMetricValue(dailySummary.currentDd, displayFormat, currency)}
                </span>
              </div>
              <div>
                <span className="mp-faint block">Recovery</span>
                <span className="font-mono font-semibold tabular-nums mp-text">
                  {stats.recoveryFactor !== null ? `${stats.recoveryFactor.toFixed(2)}x` : '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="mp-faint block">Total R</span>
                <span className={`font-mono font-semibold tabular-nums ${stats.totalR !== null && stats.totalR < 0 ? 'mp-red' : 'mp-text'}`}>
                  {stats.totalR !== null ? `${stats.totalR >= 0 ? '+' : ''}${stats.totalR.toFixed(1)}R` : '—'}
                </span>
              </div>
            </div>
          </section>

          {/* 3. P&L by Pair / Strategy / Weekday (4 cols) */}
          <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold mp-text tracking-[-0.01em]">P&amp;L Drivers</h2>
                <p className="text-[11.5px] mp-faint mt-0.5">Where profits and losses come from</p>
              </div>
              <div className="inline-flex items-center p-0.5 rounded-lg mp-surface-2 border mp-border shrink-0">
                {(
                  [
                    { id: 'pair', label: 'Pairs' },
                    { id: 'strategy', label: 'Setups' },
                    { id: 'weekday', label: 'Days' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setBreakdownDim(d.id)}
                    className={`px-2 py-0.5 text-[10.5px] rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      breakdownDim === d.id ? 'mp-surface mp-text font-semibold' : 'mp-muted hover:mp-text'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[195px] w-full">
              {breakdownRows.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs mp-faint text-center">
                  No closed trades to break down yet.
                </div>
              ) : breakdownDim === 'weekday' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={breakdownRows} margin={{ top: 8, right: 6, left: -8, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: axisInk, fontSize: 10.5 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                      tick={{ fill: axisInk, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <ReferenceLine y={0} stroke={axisInk} strokeOpacity={0.45} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      cursor={{ fill: isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)' }}
                      formatter={(val: unknown, _n: unknown, item: { payload?: { trades?: number; winRate?: number } }) => [
                        `${formatMetricValue(Number(val), displayFormat, currency, { signed: true })} · ${item?.payload?.trades ?? 0} trades (${item?.payload?.winRate ?? 0}% WR)`,
                        'Net',
                      ]}
                    />
                    <Bar dataKey="net" radius={[4, 4, 0, 0]} maxBarSize={30}>
                      {breakdownRows.map((row) => (
                        <Cell key={row.name} fill={row.net >= 0 ? positiveHex : negativeHex} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={breakdownRows} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                      tick={{ fill: axisInk, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fill: axisInk, fontSize: 10.5 }}
                      axisLine={false}
                      tickLine={false}
                      width={72}
                    />
                    <ReferenceLine x={0} stroke={axisInk} strokeOpacity={0.45} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      cursor={{ fill: isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)' }}
                      formatter={(val: unknown, _n: unknown, item: { payload?: { trades?: number; winRate?: number } }) => [
                        `${formatMetricValue(Number(val), displayFormat, currency, { signed: true })} · ${item?.payload?.trades ?? 0} trades (${item?.payload?.winRate ?? 0}% WR)`,
                        'Net',
                      ]}
                    />
                    <Bar dataKey="net" radius={[0, 4, 4, 0]} maxBarSize={18}>
                      {breakdownRows.map((row) => (
                        <Cell key={row.name} fill={row.net >= 0 ? positiveHex : negativeHex} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="flex items-center justify-between pt-2.5 border-t mp-border-subtle text-[11px] mp-faint tabular-nums">
              <span>
                Top{' '}
                {breakdownDim === 'pair' ? 'pairs' : breakdownDim === 'strategy' ? 'setups' : 'days'}
              </span>
              <span className="font-mono">
                {breakdownRows.length} active
              </span>
            </div>
          </section>
        </div>

        {/* ── Row 4: Editorial Split — Left (Progress Tracker + Trade Log) | Right (Monthly P&L Calendar + Weekly Rail) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch pb-8">
          {/* Left Column (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-4 min-w-0">
            {/* Habit Consistency Heatmap — Responsive 12-col CSS Grid (zero overflow) */}
            <section className="mp-surface border mp-border rounded-xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[14px] font-semibold mp-text tracking-[-0.01em]">Progress Tracker</h2>
                  <p className="text-[11.5px] mp-faint mt-0.5 tabular-nums">
                    {heatmapData.activeDaysIn12W} active days in the last 12 weeks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('journal')}
                  className="text-[11.5px] mp-green hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open journal
                </button>
              </div>

              <div className="grid grid-cols-12 gap-[4px]">
                {heatmapData.cols.map((col, ci) => (
                  <div key={ci} className="flex flex-col gap-[4px] min-w-0">
                    <span className="h-3.5 text-[9.5px] font-mono mp-faint leading-none truncate">
                      {col.monthLabel}
                    </span>
                    {col.days.map((d) => (
                      <div
                        key={d.iso}
                        title={`${d.iso}${d.level >= 0 ? ` · ${d.score > 0 ? 'Logged' : 'Quiet'}` : ''}`}
                        className="aspect-square w-full rounded-[3px] transition-transform duration-150 hover:scale-110"
                        style={{ backgroundColor: heatmapColor(d.level) }}
                      />
                    ))}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2 pt-2.5 border-t mp-border-subtle text-center">
                <div>
                  <p className="text-[13px] font-mono font-semibold tabular-nums mp-text">{journalArtifacts.notes}</p>
                  <p className="text-[10px] mp-faint">Notes</p>
                </div>
                <div>
                  <p className="text-[13px] font-mono font-semibold tabular-nums mp-text">{journalArtifacts.voice}</p>
                  <p className="text-[10px] mp-faint">Voice</p>
                </div>
                <div>
                  <p className="text-[13px] font-mono font-semibold tabular-nums mp-text">{journalArtifacts.shots}</p>
                  <p className="text-[10px] mp-faint">Charts</p>
                </div>
                <div>
                  <p className="text-[13px] font-mono font-semibold tabular-nums mp-text">{journalArtifacts.checklistsDone}</p>
                  <p className="text-[10px] mp-faint">Checked</p>
                </div>
              </div>

              <div className="space-y-2 pt-2.5 border-t mp-border-subtle">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="mp-muted">Today&apos;s discipline checks</span>
                  <span className="font-mono font-semibold tabular-nums mp-text">
                    {heatmapData.todayScore} / {heatmapData.totalChecks}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full overflow-hidden mp-surface-2">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(heatmapData.todayScore / heatmapData.totalChecks) * 100}%`,
                      backgroundColor: positiveHex,
                    }}
                  />
                </div>
                <div className="flex items-center justify-end gap-1 text-[10px] mp-faint">
                  <span>Less</span>
                  {[0, 1, 2, 3, 4].map((lv) => (
                    <span
                      key={lv}
                      className="w-2.5 h-2.5 rounded-[2px]"
                      style={{ backgroundColor: heatmapColor(lv) }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>
            </section>

            {/* Journaled Entries / Trades / Open Positions */}
            <section className="mp-surface border mp-border rounded-xl p-5 flex-1 flex flex-col min-w-0">
              <div className="flex items-center justify-between gap-2 pb-3 border-b mp-border-subtle">
                <div className="inline-flex items-center gap-3.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLeftTab('all')}
                    className={`pb-1 font-semibold cursor-pointer border-b-2 transition-colors whitespace-nowrap ${
                      leftTab === 'all' ? 'mp-text border-emerald-500' : 'mp-faint border-transparent hover:mp-text'
                    }`}
                  >
                    Journaled ({scopedEntries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftTab('trades')}
                    className={`pb-1 font-semibold cursor-pointer border-b-2 transition-colors whitespace-nowrap ${
                      leftTab === 'trades' ? 'mp-text border-emerald-500' : 'mp-faint border-transparent hover:mp-text'
                    }`}
                  >
                    Trades ({scopedTrades.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftTab('open')}
                    className={`pb-1 font-semibold cursor-pointer border-b-2 transition-colors whitespace-nowrap ${
                      leftTab === 'open' ? 'mp-text border-emerald-500' : 'mp-faint border-transparent hover:mp-text'
                    }`}
                  >
                    Open ({openTrades.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    leftTab === 'all'
                      ? onNavigate('journal')
                      : isBacktest
                        ? onNavigate('backtest')
                        : onOpenTrades
                          ? onOpenTrades({ tab: 'all' })
                          : onNavigate('trades')
                  }
                  className="text-[11.5px] mp-green hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  View all
                </button>
              </div>

              {(leftTab === 'all' ? recentJournaled : leftTab === 'trades' ? recentTrades : openTrades).length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-8 text-center gap-2">
                  <BookOpen className="w-5 h-5 mp-faint" />
                  <p className="text-xs mp-muted">
                    No {leftTab === 'open' ? 'open positions' : leftTab === 'trades' ? 'trades' : 'journals'} in this view yet.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[11px] mp-faint border-b mp-border-subtle">
                        <th className="py-2 pr-2 text-left font-medium">Date</th>
                        <th className="py-2 px-2 text-left font-medium">Entry</th>
                        <th className="py-2 px-2 text-right font-medium">R</th>
                        <th className="py-2 pl-2 text-right font-medium">Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y mp-border-subtle">
                      {(leftTab === 'all' ? recentJournaled : leftTab === 'trades' ? recentTrades : openTrades).map((t) => {
                        const closed = isClosedTrade(t);
                        const pnl = netRealised(t);
                        const isTrade = t.entryType === 'trade';
                        const effOutcome = getEffectiveOutcome(t);
                        return (
                          <tr
                            key={t.id}
                            onClick={() => onOpenEntry(t.id)}
                            className="h-9 hover:mp-surface-2/60 cursor-pointer transition-colors"
                          >
                            <td className="pr-2 font-mono tabular-nums mp-muted whitespace-nowrap">
                              {shortDateLabel(getEntryDate(t))}
                            </td>
                            <td className="px-2 font-medium mp-text max-w-[140px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="truncate">
                                  {isTrade ? t.instrument || t.title || 'Trade' : t.title || t.entryType}
                                </span>
                                {isTrade && t.direction && t.direction !== 'N/A' && (
                                  <span
                                    className={`text-[10px] font-mono shrink-0 ${
                                      t.direction === 'Long' ? 'mp-green' : 'mp-red'
                                    }`}
                                  >
                                    {t.direction === 'Long' ? 'L' : 'S'}
                                  </span>
                                )}
                                {scope === 'All' && (
                                  <span className="text-[9.5px] font-mono mp-faint shrink-0">
                                    {t.accountType === 'Backtest' ? 'BT' : t.accountType[0]}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td
                              className={`px-2 font-mono tabular-nums text-right whitespace-nowrap ${
                                typeof t.achievedR !== 'number'
                                  ? 'mp-faint'
                                  : t.achievedR > 0
                                    ? 'mp-green'
                                    : t.achievedR < 0
                                      ? 'mp-red'
                                      : 'mp-muted'
                              }`}
                            >
                              {typeof t.achievedR === 'number'
                                ? `${t.achievedR > 0 ? '+' : ''}${t.achievedR.toFixed(1)}R`
                                : '—'}
                            </td>
                            <td
                              className={`pl-2 font-mono font-semibold tabular-nums text-right whitespace-nowrap ${
                                !closed ? 'mp-faint' : pnl > 0 ? 'mp-green' : pnl < 0 ? 'mp-red' : 'mp-muted'
                              }`}
                            >
                              {closed
                                ? formatMetricValue(pnl, displayFormat === 'privacy' ? 'privacy' : 'currency', currency, {
                                    signed: true,
                                  })
                                : isTrade
                                  ? effOutcome || 'Open'
                                  : t.entryType === 'reflection'
                                    ? 'Note'
                                    : t.entryType === 'voice'
                                      ? 'Voice'
                                      : 'Note'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Dominant Monthly P&L Calendar with Weekly Summary Rail (8 cols) */}
          <section className="lg:col-span-8 mp-surface border mp-border rounded-xl p-5 flex flex-col gap-4 min-w-0">
            {/* Calendar Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h2 className="text-[15px] font-semibold mp-text min-w-[144px] text-center tracking-[-0.01em]">
                  {monthTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={jumpToThisMonth}
                  className="px-3 py-1.5 rounded-lg border mp-border mp-surface-2 text-[11.5px] font-medium mp-text hover:opacity-85 cursor-pointer whitespace-nowrap shrink-0"
                >
                  This month
                </button>
                {monthStats.totalEntries === 0 && modeEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={handleJumpLatestEntryMonth}
                    className="px-3 py-1.5 rounded-lg text-[11.5px] font-medium bg-sky-500/15 text-sky-600 dark:text-sky-300 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Jump to latest journal
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs tabular-nums">
                <div className="flex items-center gap-1.5">
                  <span className="mp-faint">Monthly</span>
                  <span
                    className={`font-mono font-semibold ${
                      monthStats.pnl > 0 ? 'mp-green' : monthStats.pnl < 0 ? 'mp-red' : 'mp-text'
                    }`}
                  >
                    {compactMoney(monthStats.pnl, currency, displayFormat)}
                  </span>
                </div>
                <span aria-hidden="true" className="mp-faint">·</span>
                <span className="mp-muted font-mono text-[11.5px]">
                  {monthStats.days}d / {monthStats.trades} trades
                  {monthStats.winPct !== null ? ` (${monthStats.winPct}%)` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                  title="Open full calendar"
                  aria-label="Open full calendar"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 7 Days + Weekly Totals Rail */}
            <div className="overflow-x-auto flex-1 flex flex-col">
              <div className="min-w-[660px] flex-1 flex flex-col gap-1.5">
                <div className="grid grid-cols-8 gap-1.5 text-center text-[11px] font-medium mp-muted">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d} className="py-1.5 rounded-lg mp-surface-2/60">
                      {d}
                    </div>
                  ))}
                  <div className="py-1.5 rounded-lg mp-surface-2/60">Weekly</div>
                </div>

                <div className="flex-1 flex flex-col gap-1.5">
                  {calendarWeeks.map((week) => (
                    <div key={week.weekNum} className="grid grid-cols-8 gap-1.5 flex-1">
                      {week.cells.map((cell, ci) => {
                        if (!cell) {
                          return (
                            <div
                              key={`empty-${week.weekNum}-${ci}`}
                              className="min-h-[86px] rounded-xl border mp-border-subtle opacity-30 mp-surface-2/40"
                            />
                          );
                        }
                        const hasTrades = Boolean(cell.data && cell.data.trades > 0);
                        const openCount = cell.data?.openTrades || 0;
                        const totalCount = cell.data?.entries.length || 0;
                        const pnl = cell.data?.pnl || 0;
                        const winRate =
                          cell.data && cell.data.trades > 0
                            ? (cell.data.wins / cell.data.trades) * 100
                            : 0;
                        const isSelected = selectedCalDate === cell.iso;

                        const toneClass = !hasTrades
                          ? totalCount > 0
                            ? 'bg-sky-500/8 border-sky-500/25 hover:bg-sky-500/14'
                            : 'mp-input mp-border-subtle hover:mp-border'
                          : pnl > 0
                            ? isLight
                              ? 'bg-[#e6f7ee] border-[#9fdcb9] hover:bg-[#daf2e5]'
                              : 'bg-emerald-500/13 border-emerald-500/35 hover:bg-emerald-500/20'
                            : pnl < 0
                              ? isLight
                                ? 'bg-[#fcebec] border-[#efb3b6] hover:bg-[#f9dee0]'
                                : 'bg-rose-500/13 border-rose-500/35 hover:bg-rose-500/20'
                              : isLight
                                ? 'bg-slate-100 border-slate-300/80'
                                : 'bg-slate-500/12 border-slate-500/30';

                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            onClick={() =>
                              setSelectedCalDate((prev) => (prev === cell.iso ? null : cell.iso))
                            }
                            className={`relative min-h-[86px] p-2.5 rounded-xl border text-left flex flex-col justify-between transition-colors duration-150 cursor-pointer ${toneClass} ${
                              isSelected ? 'ring-2 ring-emerald-500' : ''
                            } ${cell.isToday && !isSelected ? 'ring-1 ring-emerald-500/70' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[11px] font-mono tabular-nums ${
                                  cell.isToday ? 'mp-green font-bold' : 'mp-muted'
                                }`}
                              >
                                {cell.day}
                              </span>
                              {cell.data?.hasNote && (
                                <FileText className="w-3 h-3 mp-faint shrink-0" />
                              )}
                            </div>

                            {hasTrades ? (
                              <div className="space-y-0.5 min-w-0 text-right">
                                <p
                                  className={`text-[13px] font-mono font-bold tabular-nums leading-tight truncate ${
                                    pnl > 0 ? 'mp-green' : pnl < 0 ? 'mp-red' : 'mp-text'
                                  }`}
                                >
                                  {compactMoney(pnl, currency, displayFormat)}
                                </p>
                                <p className="text-[10px] font-mono mp-muted tabular-nums leading-tight">
                                  {cell.data!.trades} {cell.data!.trades === 1 ? 'trade' : 'trades'}
                                </p>
                                <p className="text-[9.5px] font-mono mp-faint tabular-nums leading-tight">
                                  {winRate.toFixed(0)}% WR
                                </p>
                              </div>
                            ) : openCount > 0 ? (
                              <div className="space-y-0.5 min-w-0 text-right">
                                <p className="text-[11px] font-mono font-semibold text-sky-600 dark:text-sky-300 leading-tight">
                                  {openCount} open
                                </p>
                                {totalCount > openCount && (
                                  <p className="text-[9.5px] font-mono mp-faint leading-tight">
                                    +{totalCount - openCount} note
                                  </p>
                                )}
                              </div>
                            ) : totalCount > 0 ? (
                              <p className="text-[10px] font-mono text-sky-600 dark:text-sky-300 text-right">
                                {totalCount} {totalCount === 1 ? 'journal' : 'journals'}
                              </p>
                            ) : null}
                          </button>
                        );
                      })}

                      {/* Weekly Total Cell */}
                      <div className="min-h-[86px] p-2.5 rounded-xl border mp-border mp-surface-2/60 flex flex-col justify-between text-right">
                        <span className="text-[10.5px] font-medium mp-muted text-left">
                          Week {week.weekNum}
                        </span>
                        <div className="space-y-0.5">
                          <p
                            className={`text-[13px] font-mono font-bold tabular-nums truncate leading-tight ${
                              week.activeDays === 0
                                ? 'mp-faint'
                                : week.weekPnL > 0
                                  ? 'mp-green'
                                  : week.weekPnL < 0
                                    ? 'mp-red'
                                    : 'mp-text'
                            }`}
                          >
                            {week.activeDays > 0
                              ? compactMoney(week.weekPnL, currency, displayFormat)
                              : compactMoney(0, currency, displayFormat)}
                          </p>
                          <p className="text-[10px] font-mono mp-faint tabular-nums">
                            {week.activeDays} {week.activeDays === 1 ? 'day' : 'days'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Expandable Selected Day Detail Drawer */}
            {selectedCalDate && (
              <div className="p-4 rounded-xl border mp-border mp-surface-2 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold mp-text">{selectedCalDate}</span>
                    {selectedDayStats && selectedDayStats.trades > 0 && (
                      <>
                        <span aria-hidden="true" className="mp-faint">·</span>
                        <span
                          className={`font-mono font-semibold ${
                            selectedDayStats.pnl > 0
                              ? 'mp-green'
                              : selectedDayStats.pnl < 0
                                ? 'mp-red'
                                : 'mp-text'
                          }`}
                        >
                          {formatMetricValue(
                            selectedDayStats.pnl,
                            displayFormat === 'privacy' ? 'privacy' : 'currency',
                            currency,
                            { signed: true }
                          )}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="mp-faint">·</span>
                    <span className="mp-faint">
                      {selectedDayEntries.length}{' '}
                      {selectedDayEntries.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCalDate(null)}
                    className="p-1 rounded-md mp-muted hover:mp-text cursor-pointer"
                    aria-label="Close day summary"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {selectedDayEntries.length === 0 ? (
                  <p className="text-xs mp-faint">No trades or notes logged on this date under {scope}.</p>
                ) : (
                  <div className="divide-y mp-border-subtle">
                    {selectedDayEntries.map((e) => {
                      const closed = isClosedTrade(e);
                      const pnl = netRealised(e);
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => onOpenEntry(e.id)}
                          className="w-full py-2 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium mp-text truncate">{e.title}</p>
                            <p className="text-[11px] mp-faint font-mono">
                              {e.instrument || e.entryType}
                              {e.direction && e.direction !== 'N/A' ? ` · ${e.direction}` : ''}
                              {e.outcome && e.outcome !== 'N/A' ? ` · ${e.outcome}` : ''}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                              !closed ? 'mp-faint' : pnl > 0 ? 'mp-green' : pnl < 0 ? 'mp-red' : 'mp-text'
                            }`}
                          >
                            {closed
                              ? formatMetricValue(
                                  pnl,
                                  displayFormat === 'privacy' ? 'privacy' : 'currency',
                                  currency,
                                  { signed: true }
                                )
                              : 'Open journal'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
