import type { DisplayFormat, JournalEntry, PsychCheckIn } from '../types/mindpip';
import { getChecklistPercent, netRealised, formatCurrency } from './format';

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | '30d'
  | '90d'
  | 'ytd'
  | 'all';

export const DATE_RANGE_OPTIONS: { id: DateRangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This week' },
  { id: 'last_week', label: 'Last week' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'ytd', label: 'YTD' },
  { id: 'all', label: 'All time' },
];

export type TradingSessionBucket = 'Asian' | 'London' | 'Overlap' | 'New York' | 'Unlogged';

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getDateRangeBounds(preset: DateRangePreset): { start: string | null; end: string | null } {
  if (preset === 'all') return { start: null, end: null };
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  if (preset === 'today') {
    const t = toISO(now);
    return { start: t, end: t };
  }
  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const s = toISO(y);
    return { start: s, end: s };
  }
  if (preset === 'this_week') {
    const day = (now.getDay() + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - day);
    return { start: toISO(monday), end: toISO(now) };
  }
  if (preset === 'last_week') {
    const day = (now.getDay() + 6) % 7;
    const thisMonday = new Date(now);
    thisMonday.setDate(now.getDate() - day);
    const lastMonday = new Date(thisMonday);
    lastMonday.setDate(thisMonday.getDate() - 7);
    const lastSunday = new Date(thisMonday);
    lastSunday.setDate(thisMonday.getDate() - 1);
    return { start: toISO(lastMonday), end: toISO(lastSunday) };
  }
  if (preset === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: toISO(start), end: toISO(now) };
  }
  if (preset === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { start: toISO(start), end: toISO(end) };
  }
  if (preset === '30d') {
    const start = new Date(now);
    start.setDate(now.getDate() - 29);
    return { start: toISO(start), end: toISO(now) };
  }
  if (preset === '90d') {
    const start = new Date(now);
    start.setDate(now.getDate() - 89);
    return { start: toISO(start), end: toISO(now) };
  }
  const ytdStart = new Date(now.getFullYear(), 0, 1);
  return { start: toISO(ytdStart), end: toISO(now) };
}

export function getEffectiveOutcome(entry: JournalEntry): JournalEntry['outcome'] {
  const hasRealised =
    typeof entry.realisedPnL === 'number' && Number.isFinite(entry.realisedPnL);
  if (entry.entryType === 'trade' && hasRealised) {
    if (!entry.outcome || entry.outcome === 'Open' || entry.outcome === 'N/A') {
      if (entry.realisedPnL! > 0) return 'Win';
      if (entry.realisedPnL! < 0) return 'Loss';
      return 'Breakeven';
    }
  }
  return entry.outcome;
}

export function isClosedTrade(entry: JournalEntry): boolean {
  if (entry.entryType !== 'trade') return false;
  const eff = getEffectiveOutcome(entry);
  return Boolean(eff) && !['Open', 'No Trade', 'N/A'].includes(eff as string);
}

export function isInDateRange(date: string, preset: DateRangePreset): boolean {
  if (!date) return false;
  const { start, end } = getDateRangeBounds(preset);
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

export function parseNumeric(raw?: string | number | null): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function getPipSize(instrument?: string): number | null {
  if (!instrument) return null;
  const sym = instrument.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (sym.includes('JPY')) return 0.01;
  if (sym.includes('XAU') || sym.includes('GOLD')) return 0.1;
  if (sym.includes('XAG') || sym.includes('SILVER')) return 0.01;
  if (/^[A-Z]{6}$/.test(sym)) return 0.0001;
  return null;
}

/**
 * Estimates signed pips only when stop-loss and achievedR (with intended entry) exist.
 * Returns null honestly when inputs are missing so numbers are never fabricated.
 */
export function estimateTradePips(entry: JournalEntry): number | null {
  const pipSize = getPipSize(entry.instrument);
  if (!pipSize) return null;
  const intended = parseNumeric(entry.beforeTrade?.intendedEntry);
  const sl = parseNumeric(entry.beforeTrade?.stopLoss);
  if (intended === null || sl === null || typeof entry.achievedR !== 'number') return null;
  const riskPrice = Math.abs(intended - sl);
  if (riskPrice <= 0) return null;
  const riskPips = riskPrice / pipSize;
  return Number((riskPips * entry.achievedR).toFixed(1));
}

export function getTradePercentImpact(entry: JournalEntry): number | null {
  if (typeof entry.riskPercent !== 'number' || typeof entry.achievedR !== 'number') return null;
  return Number((entry.riskPercent * entry.achievedR).toFixed(2));
}

export function getTradeValueForFormat(entry: JournalEntry, format: DisplayFormat): number | null {
  if (format === 'currency' || format === 'privacy') return netRealised(entry);
  if (format === 'r') return typeof entry.achievedR === 'number' ? entry.achievedR : null;
  if (format === 'percent') return getTradePercentImpact(entry);
  return estimateTradePips(entry);
}

export function formatMetricValue(
  value: number | null | undefined,
  format: DisplayFormat,
  currency = 'USD',
  opts: { signed?: boolean } = {}
): string {
  if (format === 'privacy') return '••••';
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = opts.signed && value > 0 ? '+' : '';
  if (format === 'currency') return formatCurrency(value, currency);
  if (format === 'percent') return `${sign}${value.toFixed(2)}%`;
  if (format === 'r') return `${sign}${value.toFixed(2)}R`;
  return `${sign}${value.toFixed(1)} pips`;
}

export function formatAxisValue(value: number, format: DisplayFormat, currency = 'USD'): string {
  if (format === 'privacy') return '••';
  if (format === 'r') return `${value >= 0 ? '+' : ''}${value.toFixed(1)}R`;
  if (format === 'percent') return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
  if (format === 'pips') return `${value >= 0 ? '+' : ''}${Math.round(value)}p`;
  const abs = Math.abs(value);
  const sym = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency === 'JPY' ? '¥' : '$';
  if (abs >= 1000) return `${value < 0 ? '-' : ''}${sym}${(abs / 1000).toFixed(1)}k`;
  return `${value < 0 ? '-' : ''}${sym}${Math.round(abs)}`;
}

export function getSessionFromTime(time?: string): TradingSessionBucket {
  if (!time) return 'Unlogged';
  const match = time.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 'Unlogged';
  const hour = Number(match[1]);
  if (!Number.isFinite(hour)) return 'Unlogged';
  if (hour >= 0 && hour < 7) return 'Asian';
  if (hour >= 7 && hour < 12) return 'London';
  if (hour >= 12 && hour < 16) return 'Overlap';
  if (hour >= 16 && hour < 21) return 'New York';
  return 'Asian';
}

export interface CoreTradeStats {
  totalClosed: number;
  totalOpen: number;
  wins: number;
  losses: number;
  breakeven: number;
  netPnL: number;
  grossProfit: number;
  grossLoss: number;
  displayTotal: number | null;
  displayCoverage: number;
  winRate: number | null;
  lossRate: number | null;
  profitFactor: number | null;
  expectancy: number | null;
  avgWin: number | null;
  avgLoss: number | null;
  largestWin: number | null;
  largestLoss: number | null;
  avgR: number | null;
  totalR: number | null;
  avgPlannedRR: number | null;
  maxDrawdown: number;
  maxDrawdownDisplay: number | null;
  recoveryFactor: number | null;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  ruleAdherencePct: number | null;
  avgChecklistPct: number | null;
  disciplinedLosses: number;
  profitableRuleBreaks: number;
  ruleBreaks: number;
  minorDeviations: number;
  followedCount: number;
  avgExecutionScore: number | null;
}

const EXEC_SCORE: Record<string, number> = { A: 4, B: 3, C: 2, D: 1 };

export function computeTradeStats(
  closedTrades: JournalEntry[],
  allTradesForOpen: JournalEntry[] = closedTrades,
  format: DisplayFormat = 'currency'
): CoreTradeStats {
  const sorted = [...closedTrades].sort((a, b) =>
    `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`)
  );
  const totalOpen = allTradesForOpen.filter(
    (t) => t.entryType === 'trade' && getEffectiveOutcome(t) === 'Open'
  ).length;

  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let largestWin: number | null = null;
  let largestLoss: number | null = null;

  const winValues: number[] = [];
  const lossValues: number[] = [];
  const rValues: number[] = [];
  const plannedRRs: number[] = [];
  const checklistVals: number[] = [];
  const execVals: number[] = [];

  let displaySum = 0;
  let displayCoverage = 0;

  let running = 0;
  let peak = 0;
  let maxDrawdown = 0;

  let dRunning = 0;
  let dPeak = 0;
  let dMaxDd = 0;

  let curWinStreak = 0;
  let curLossStreak = 0;
  let maxConsecutiveWins = 0;
  let maxConsecutiveLosses = 0;

  let followedCount = 0;
  let minorDeviations = 0;
  let ruleBreaks = 0;
  let disciplinedLosses = 0;
  let profitableRuleBreaks = 0;

  for (const t of sorted) {
    const pnl = netRealised(t);
    running += pnl;
    if (running > peak) peak = running;
    const dd = peak - running;
    if (dd > maxDrawdown) maxDrawdown = dd;

    const dVal = getTradeValueForFormat(t, format);
    if (dVal !== null && format !== 'privacy') {
      displayCoverage++;
      displaySum += dVal;
      dRunning += dVal;
      if (dRunning > dPeak) dPeak = dRunning;
      const dDd = dPeak - dRunning;
      if (dDd > dMaxDd) dMaxDd = dDd;
    }

    const effOutcome = getEffectiveOutcome(t);
    if (effOutcome === 'Win') {
      wins++;
      curWinStreak++;
      curLossStreak = 0;
      if (curWinStreak > maxConsecutiveWins) maxConsecutiveWins = curWinStreak;
    } else if (effOutcome === 'Loss') {
      losses++;
      curLossStreak++;
      curWinStreak = 0;
      if (curLossStreak > maxConsecutiveLosses) maxConsecutiveLosses = curLossStreak;
    } else {
      breakeven++;
      curWinStreak = 0;
      curLossStreak = 0;
    }

    if (pnl > 0) {
      grossProfit += pnl;
      winValues.push(pnl);
      if (largestWin === null || pnl > largestWin) largestWin = pnl;
    } else if (pnl < 0) {
      grossLoss += Math.abs(pnl);
      lossValues.push(pnl);
      if (largestLoss === null || pnl < largestLoss) largestLoss = pnl;
    }

    if (typeof t.achievedR === 'number') rValues.push(t.achievedR);
    if (typeof t.plannedRR === 'number') plannedRRs.push(t.plannedRR);

    const cl = getChecklistPercent(t);
    if (cl !== null) checklistVals.push(cl);

    if (t.executionQuality && t.executionQuality in EXEC_SCORE) {
      execVals.push(EXEC_SCORE[t.executionQuality]);
    }

    if (t.ruleAdherence === 'Followed') {
      followedCount++;
      if (effOutcome === 'Loss') disciplinedLosses++;
    } else if (t.ruleAdherence === 'Minor Deviation') {
      minorDeviations++;
    } else if (t.ruleAdherence === 'Rule Break') {
      ruleBreaks++;
      if (effOutcome === 'Win') profitableRuleBreaks++;
    }
  }

  const netPnL = grossProfit - grossLoss;
  const ratedRules = followedCount + minorDeviations + ruleBreaks;
  const winRate = sorted.length > 0 ? Math.round((wins / sorted.length) * 1000) / 10 : null;
  const lossRate = sorted.length > 0 ? Math.round((losses / sorted.length) * 1000) / 10 : null;
  const avgWin = winValues.length > 0 ? winValues.reduce((a, b) => a + b, 0) / winValues.length : null;
  const avgLoss = lossValues.length > 0 ? lossValues.reduce((a, b) => a + b, 0) / lossValues.length : null;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : null;
  const expectancy = sorted.length > 0 ? netPnL / sorted.length : null;
  const totalR = rValues.length > 0 ? rValues.reduce((a, b) => a + b, 0) : null;
  const avgR = rValues.length > 0 && totalR !== null ? totalR / rValues.length : null;
  const avgPlannedRR =
    plannedRRs.length > 0 ? plannedRRs.reduce((a, b) => a + b, 0) / plannedRRs.length : null;
  const recoveryFactor = maxDrawdown > 0 ? netPnL / maxDrawdown : null;

  return {
    totalClosed: sorted.length,
    totalOpen,
    wins,
    losses,
    breakeven,
    netPnL,
    grossProfit,
    grossLoss,
    displayTotal:
      format === 'privacy'
        ? null
        : format === 'currency'
          ? netPnL
          : displayCoverage > 0
            ? displaySum
            : null,
    displayCoverage,
    winRate,
    lossRate,
    profitFactor,
    expectancy,
    avgWin,
    avgLoss,
    largestWin,
    largestLoss,
    avgR,
    totalR,
    avgPlannedRR,
    maxDrawdown,
    maxDrawdownDisplay:
      format === 'privacy'
        ? null
        : format === 'currency'
          ? maxDrawdown
          : displayCoverage > 0
            ? dMaxDd
            : null,
    recoveryFactor,
    maxConsecutiveWins,
    maxConsecutiveLosses,
    ruleAdherencePct: ratedRules > 0 ? Math.round((followedCount / ratedRules) * 100) : null,
    avgChecklistPct:
      checklistVals.length > 0
        ? Math.round(checklistVals.reduce((a, b) => a + b, 0) / checklistVals.length)
        : null,
    disciplinedLosses,
    profitableRuleBreaks,
    ruleBreaks,
    minorDeviations,
    followedCount,
    avgExecutionScore:
      execVals.length > 0
        ? Number((execVals.reduce((a, b) => a + b, 0) / execVals.length).toFixed(2))
        : null,
  };
}

export interface EquityPoint {
  key: string;
  label: string;
  date: string;
  value: number;
  cumulative: number;
  drawdown: number;
  trades: number;
  wins: number;
  winRate: number;
}

export function buildEquitySeries(
  closedTrades: JournalEntry[],
  granularity: 'daily' | 'weekly' | 'monthly',
  format: DisplayFormat
): EquityPoint[] {
  const effectiveFormat: DisplayFormat = format === 'privacy' ? 'currency' : format;
  const map = new Map<string, { value: number; trades: number; wins: number; date: string }>();
  const sorted = [...closedTrades].sort((a, b) =>
    `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`)
  );

  for (const t of sorted) {
    const val = getTradeValueForFormat(t, effectiveFormat);
    if (val === null) continue;
    let key = t.date;
    if (granularity === 'monthly') {
      key = t.date.slice(0, 7);
    } else if (granularity === 'weekly') {
      const d = new Date(`${t.date}T00:00:00`);
      const day = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - day);
      key = toISO(d);
    }
    const prev = map.get(key) || { value: 0, trades: 0, wins: 0, date: key };
    prev.value += val;
    prev.trades += 1;
    if (getEffectiveOutcome(t) === 'Win') prev.wins += 1;
    map.set(key, prev);
  }

  let cumulative = 0;
  let peak = 0;
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, row]) => {
      cumulative += row.value;
      if (cumulative > peak) peak = cumulative;
      const drawdown = -(peak - cumulative);
      const label =
        granularity === 'monthly'
          ? new Date(`${key}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
          : new Date(`${key}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      return {
        key,
        label,
        date: row.date,
        value: Number(row.value.toFixed(2)),
        cumulative: Number(cumulative.toFixed(2)),
        drawdown: Number(drawdown.toFixed(2)),
        trades: row.trades,
        wins: row.wins,
        winRate: row.trades > 0 ? Math.round((row.wins / row.trades) * 100) : 0,
      };
    });
}

export interface GroupBreakdownRow {
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnL: number;
  displayValue: number | null;
  avgR: number | null;
  profitFactor: number | null;
  adherencePct: number | null;
}

export function buildGroupBreakdown(
  closedTrades: JournalEntry[],
  keyFn: (t: JournalEntry) => string,
  format: DisplayFormat = 'currency'
): GroupBreakdownRow[] {
  const effectiveFormat: DisplayFormat = format === 'privacy' ? 'currency' : format;
  const groups = new Map<string, JournalEntry[]>();
  for (const t of closedTrades) {
    const k = keyFn(t);
    const list = groups.get(k) || [];
    list.push(t);
    groups.set(k, list);
  }
  return Array.from(groups.entries()).map(([label, list]) => {
    const s = computeTradeStats(list, list, effectiveFormat);
    return {
      label,
      trades: s.totalClosed,
      wins: s.wins,
      losses: s.losses,
      winRate: s.winRate ?? 0,
      netPnL: Number(s.netPnL.toFixed(2)),
      displayValue: s.displayTotal !== null ? Number(s.displayTotal.toFixed(2)) : null,
      avgR: s.avgR !== null ? Number(s.avgR.toFixed(2)) : null,
      profitFactor: s.profitFactor !== null ? Number(s.profitFactor.toFixed(2)) : null,
      adherencePct: s.ruleAdherencePct,
    };
  });
}

export function buildRDistribution(closedTrades: JournalEntry[]): { bucket: string; count: number; pnl: number }[] {
  const buckets = [
    { label: '≤ -2R', min: -Infinity, max: -1.5, count: 0, pnl: 0 },
    { label: '-1.5 to -0.5R', min: -1.5, max: -0.5, count: 0, pnl: 0 },
    { label: '-0.5 to 0.5R', min: -0.5, max: 0.5, count: 0, pnl: 0 },
    { label: '0.5 to 1.5R', min: 0.5, max: 1.5, count: 0, pnl: 0 },
    { label: '1.5 to 2.5R', min: 1.5, max: 2.5, count: 0, pnl: 0 },
    { label: '≥ 2.5R', min: 2.5, max: Infinity, count: 0, pnl: 0 },
  ];
  for (const t of closedTrades) {
    if (typeof t.achievedR !== 'number') continue;
    const target = buckets.find((b) => t.achievedR! >= b.min && t.achievedR! < b.max) || buckets[buckets.length - 1];
    target.count += 1;
    target.pnl += netRealised(t);
  }
  return buckets.map((b) => ({ bucket: b.label, count: b.count, pnl: Number(b.pnl.toFixed(2)) }));
}

export function buildEmotionOutcomeSummary(
  closedTrades: JournalEntry[],
  checkIns: PsychCheckIn[]
): { mood: string; trades: number; winRate: number; avgR: number | null; adherencePct: number | null }[] {
  const entryMood = new Map<string, string>();
  const dayMood = new Map<string, string>();
  for (const c of checkIns) {
    const label = c.emotionLabel || c.mood;
    if (!label) continue;
    if (c.entryId && !entryMood.has(c.entryId)) entryMood.set(c.entryId, label);
    if (c.date && !dayMood.has(c.date)) dayMood.set(c.date, label);
  }

  const rows = buildGroupBreakdown(
    closedTrades.filter((t) => entryMood.has(t.id) || dayMood.has(t.date) || Boolean(t.beforeTrade?.emotionalState)),
    (t) => entryMood.get(t.id) || t.beforeTrade?.emotionalState?.trim() || dayMood.get(t.date) || 'Unlogged',
    'currency'
  );

  return rows
    .filter((r) => r.label !== 'Unlogged' && r.trades > 0)
    .sort((a, b) => b.trades - a.trades)
    .slice(0, 6)
    .map((r) => ({
      mood: r.label,
      trades: r.trades,
      winRate: r.winRate,
      avgR: r.avgR,
      adherencePct: r.adherencePct,
    }));
}

export const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const SESSION_ORDER: TradingSessionBucket[] = ['Asian', 'London', 'Overlap', 'New York', 'Unlogged'];
