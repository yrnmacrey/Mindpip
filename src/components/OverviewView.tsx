import { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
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
  ArrowRight,
  SlidersHorizontal,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  BookOpen,
  CalendarDays,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { DisplayFormat, NavSection } from '../types/mindpip';
import type { TradesInitialFilter } from './TradesView';
import { formatCurrency, netRealised } from '../lib/format';
import {
  DATE_RANGE_OPTIONS,
  SESSION_ORDER,
  WEEKDAY_ORDER,
  buildEquitySeries,
  buildGroupBreakdown,
  buildRDistribution,
  computeTradeStats,
  formatAxisValue,
  formatMetricValue,
  getSessionFromTime,
  isClosedTrade,
  isInDateRange,
  type DateRangePreset,
} from '../lib/tradeAnalytics';

interface OverviewViewProps {
  onNavigate: (nav: NavSection) => void;
  onOpenEntry: (id: string) => void;
  onOpenTrades?: (filter?: TradesInitialFilter) => void;
}

type MainChartMode = 'cumulative' | 'daily' | 'weekly' | 'monthly' | 'drawdown';

type WidgetId = 'instrument' | 'strategy' | 'weekday' | 'session' | 'direction' | 'discipline' | 'recent';

interface WidgetPref {
  id: WidgetId;
  label: string;
  visible: boolean;
}

const DEFAULT_WIDGETS: WidgetPref[] = [
  { id: 'instrument', label: 'Performance by Instrument', visible: true },
  { id: 'strategy', label: 'Performance by Strategy', visible: true },
  { id: 'weekday', label: 'Performance by Weekday', visible: true },
  { id: 'session', label: 'Performance by Session', visible: true },
  { id: 'direction', label: 'Long vs Short & R-Distribution', visible: true },
  { id: 'discipline', label: 'Rule Adherence & Mistake Analysis', visible: true },
  { id: 'recent', label: 'Recent Journal Activity', visible: true },
];

const LAYOUT_KEY = 'tm_dashboard_layout_v1';

function loadWidgetLayout(): WidgetPref[] {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (!raw) return DEFAULT_WIDGETS;
    const saved = JSON.parse(raw) as WidgetPref[];
    if (!Array.isArray(saved)) return DEFAULT_WIDGETS;
    const known = new Map(DEFAULT_WIDGETS.map((w) => [w.id, w]));
    const merged: WidgetPref[] = [];
    for (const s of saved) {
      if (known.has(s.id)) {
        merged.push({ ...known.get(s.id)!, visible: Boolean(s.visible) });
        known.delete(s.id);
      }
    }
    known.forEach((w) => merged.push(w));
    return merged;
  } catch {
    return DEFAULT_WIDGETS;
  }
}

function saveWidgetLayout(layout: WidgetPref[]) {
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // ignore
  }
}

const FORMAT_OPTIONS: { id: DisplayFormat; label: string }[] = [
  { id: 'currency', label: '$' },
  { id: 'percent', label: '%' },
  { id: 'r', label: 'R' },
  { id: 'pips', label: 'Pips' },
  { id: 'privacy', label: 'Hide' },
];

export function OverviewView({ onNavigate, onOpenEntry, onOpenTrades }: OverviewViewProps) {
  const { entries, accountFilter, growthSnapshots, preferences } = useApp();
  const currency = preferences?.currency || 'USD';

  const [dateRange, setDateRange] = useState<DateRangePreset>('90d');
  const [instrumentFilter, setInstrumentFilter] = useState('All');
  const [strategyFilter, setStrategyFilter] = useState('All');
  const [displayFormat, setDisplayFormat] = useState<DisplayFormat>('currency');
  const [chartMode, setChartMode] = useState<MainChartMode>('cumulative');
  const [customiseOpen, setCustomiseOpen] = useState(false);
  const [widgets, setWidgets] = useState<WidgetPref[]>(loadWidgetLayout);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const updateWidgets = (next: WidgetPref[]) => {
    setWidgets(next);
    saveWidgetLayout(next);
  };

  const toggleWidget = (id: WidgetId) => {
    updateWidgets(widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateWidgets(next);
  };

  const instruments = useMemo(
    () => Array.from(new Set(entries.map((e) => e.instrument).filter(Boolean) as string[])).sort(),
    [entries]
  );
  const strategies = useMemo(
    () => Array.from(new Set(entries.map((e) => e.strategyName).filter(Boolean) as string[])).sort(),
    [entries]
  );

  // Scoped entries — strict Live/Demo separation when not Combined
  const scopedEntries = useMemo(() => {
    return entries.filter((e) => {
      if (accountFilter !== 'Combined' && e.accountType !== accountFilter) return false;
      if (!isInDateRange(e.date, dateRange)) return false;
      if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) return false;
      if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) return false;
      return true;
    });
  }, [entries, accountFilter, dateRange, instrumentFilter, strategyFilter]);

  const scopedTrades = useMemo(
    () => scopedEntries.filter((e) => e.entryType === 'trade'),
    [scopedEntries]
  );
  const closedTrades = useMemo(() => scopedTrades.filter(isClosedTrade), [scopedTrades]);

  const stats = useMemo(
    () => computeTradeStats(closedTrades, scopedTrades, displayFormat),
    [closedTrades, scopedTrades, displayFormat]
  );

  const chartGranularity =
    chartMode === 'weekly' ? 'weekly' : chartMode === 'monthly' ? 'monthly' : 'daily';

  const chartData = useMemo(
    () => buildEquitySeries(closedTrades, chartGranularity, displayFormat),
    [closedTrades, chartGranularity, displayFormat]
  );

  const byInstrument = useMemo(
    () =>
      buildGroupBreakdown(closedTrades, (t) => t.instrument || 'Unspecified', displayFormat)
        .sort((a, b) => Math.abs(b.netPnL) - Math.abs(a.netPnL))
        .slice(0, 8),
    [closedTrades, displayFormat]
  );

  const byStrategy = useMemo(
    () =>
      buildGroupBreakdown(closedTrades, (t) => t.strategyName || 'Untagged', displayFormat)
        .sort((a, b) => b.trades - a.trades)
        .slice(0, 8),
    [closedTrades, displayFormat]
  );

  const byWeekday = useMemo(() => {
    const raw = buildGroupBreakdown(
      closedTrades,
      (t) => new Date(`${t.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' }),
      displayFormat
    );
    const map = new Map(raw.map((r) => [r.label, r]));
    return WEEKDAY_ORDER.map((day) => {
      const r = map.get(day);
      return {
        label: day,
        value: r ? (r.displayValue ?? r.netPnL) : 0,
        trades: r?.trades ?? 0,
        winRate: r?.winRate ?? 0,
      };
    });
  }, [closedTrades, displayFormat]);

  const bySession = useMemo(() => {
    const raw = buildGroupBreakdown(closedTrades, (t) => getSessionFromTime(t.time), displayFormat);
    const map = new Map(raw.map((r) => [r.label, r]));
    return SESSION_ORDER.filter((s) => map.has(s)).map((s) => {
      const r = map.get(s)!;
      return { ...r, label: s };
    });
  }, [closedTrades, displayFormat]);

  const longShort = useMemo(() => {
    const raw = buildGroupBreakdown(
      closedTrades.filter((t) => t.direction === 'Long' || t.direction === 'Short'),
      (t) => t.direction || 'N/A',
      displayFormat
    );
    return {
      long: raw.find((r) => r.label === 'Long') || null,
      short: raw.find((r) => r.label === 'Short') || null,
    };
  }, [closedTrades, displayFormat]);

  const rDist = useMemo(() => buildRDistribution(closedTrades), [closedTrades]);

  // Mini Calendar map (scoped by account/instrument/strategy, independent of date range so navigation always feels natural)
  const calMap = useMemo(() => {
    const map = new Map<string, { pnl: number; count: number; wins: number }>();
    entries
      .filter((e) => {
        if (e.entryType !== 'trade' || !isClosedTrade(e)) return false;
        if (accountFilter !== 'Combined' && e.accountType !== accountFilter) return false;
        if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) return false;
        if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) return false;
        return true;
      })
      .forEach((t) => {
        const cur = map.get(t.date) || { pnl: 0, count: 0, wins: 0 };
        cur.pnl += netRealised(t);
        cur.count += 1;
        if (t.outcome === 'Win') cur.wins += 1;
        map.set(t.date, cur);
      });
    return map;
  }, [entries, accountFilter, instrumentFilter, strategyFilter]);

  const calCells = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7;
    const arr: (string | null)[] = [];
    for (let i = 0; i < offset; i++) arr.push(null);
    for (let d = 1; d <= totalDays; d++) {
      arr.push(`${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [calYear, calMonth]);

  const latestGrowth = growthSnapshots[0] || null;
  const recentEntries = useMemo(() => scopedEntries.slice(0, 6), [scopedEntries]);

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: -1 | 1) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const handleExportCsv = () => {
    if (closedTrades.length === 0) return;
    const headers = ['Date', 'Time', 'Account', 'Instrument', 'Direction', 'Outcome', 'NetPnL', 'AchievedR', 'Strategy', 'RuleAdherence', 'Execution'];
    const rows = closedTrades.map((t) => [
      t.date,
      t.time || '',
      t.accountType,
      t.instrument || '',
      t.direction || '',
      t.outcome || '',
      netRealised(t).toFixed(2),
      typeof t.achievedR === 'number' ? t.achievedR.toFixed(2) : '',
      `"${(t.strategyName || '').replace(/"/g, '""')}"`,
      t.ruleAdherence || '',
      t.executionQuality || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trademind-${accountFilter.toLowerCase()}-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isPositiveNet = stats.netPnL > 0;
  const isNegativeNet = stats.netPnL < 0;
  const mainSeriesPositive =
    chartData.length === 0 || chartData[chartData.length - 1].cumulative >= 0;

  const formatLabelNote =
    displayFormat !== 'currency' &&
    displayFormat !== 'privacy' &&
    stats.totalClosed > 0 &&
    stats.displayCoverage < stats.totalClosed
      ? `Based on ${stats.displayCoverage}/${stats.totalClosed} trades with required ${
          displayFormat === 'pips' ? 'entry/SL/R' : displayFormat === 'r' ? 'achieved R' : 'risk % & R'
        } data`
      : null;

  const drillToTrades = (filter?: TradesInitialFilter) => {
    if (onOpenTrades) onOpenTrades(filter);
    else onNavigate('trades');
  };

  const tooltipStyle = {
    backgroundColor: 'var(--mp-elevated)',
    border: '1px solid var(--mp-border)',
    borderRadius: '10px',
    fontSize: '12px',
    color: 'var(--mp-text)',
    boxShadow: 'var(--mp-shadow)',
  };

  const renderWidget = (id: WidgetId) => {
    switch (id) {
      case 'instrument':
        return (
          <section key={id} className="mp-surface border mp-border rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold mp-text">Performance by Instrument</h3>
              <button
                type="button"
                onClick={() => drillToTrades({ tab: 'all' })}
                className="text-[11px] mp-green hover:underline cursor-pointer whitespace-nowrap"
              >
                All trades →
              </button>
            </div>
            {byInstrument.length === 0 ? (
              <p className="text-xs mp-faint py-6 text-center">No closed instruments in this window.</p>
            ) : (
              <div className="divide-y mp-border-subtle">
                {byInstrument.map((row) => (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => drillToTrades({ tab: 'all', instrument: row.label })}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:mp-surface-2/60 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold mp-text truncate">{row.label}</p>
                      <p className="text-[11px] mp-faint tabular-nums">
                        {row.trades} {row.trades === 1 ? 'trade' : 'trades'} · {row.winRate}% win
                        {row.avgR !== null ? ` · ${row.avgR >= 0 ? '+' : ''}${row.avgR}R avg` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                        row.netPnL > 0 ? 'mp-green' : row.netPnL < 0 ? 'mp-red' : 'mp-neutral'
                      }`}
                    >
                      {formatMetricValue(
                        displayFormat === 'currency' ? row.netPnL : row.displayValue,
                        displayFormat,
                        currency,
                        { signed: true }
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        );

      case 'strategy':
        return (
          <section key={id} className="mp-surface border mp-border rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold mp-text">Performance by Strategy</h3>
              <button
                type="button"
                onClick={() => onNavigate('strategies')}
                className="text-[11px] mp-green hover:underline cursor-pointer whitespace-nowrap"
              >
                Playbook →
              </button>
            </div>
            {byStrategy.length === 0 ? (
              <p className="text-xs mp-faint py-6 text-center">Tag strategies on your trade pages to compare them.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b mp-border-subtle text-[10px] uppercase tracking-wider mp-faint">
                      <th className="py-2 text-left font-medium">Strategy</th>
                      <th className="py-2 text-right font-medium">Trades</th>
                      <th className="py-2 text-right font-medium">Win%</th>
                      <th className="py-2 text-right font-medium">PF</th>
                      <th className="py-2 text-right font-medium">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y mp-border-subtle">
                    {byStrategy.map((row) => (
                      <tr
                        key={row.label}
                        onClick={() => drillToTrades({ tab: 'all', strategy: row.label })}
                        className="hover:mp-surface-2/60 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 pr-2 font-medium mp-text truncate max-w-[140px]">{row.label}</td>
                        <td className="py-2.5 px-1 text-right font-mono mp-muted tabular-nums">{row.trades}</td>
                        <td className="py-2.5 px-1 text-right font-mono mp-muted tabular-nums">{row.winRate}%</td>
                        <td className="py-2.5 px-1 text-right font-mono mp-muted tabular-nums">
                          {row.profitFactor !== null ? row.profitFactor.toFixed(2) : '—'}
                        </td>
                        <td
                          className={`py-2.5 pl-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            row.netPnL > 0 ? 'mp-green' : row.netPnL < 0 ? 'mp-red' : 'mp-neutral'
                          }`}
                        >
                          {formatMetricValue(
                            displayFormat === 'currency' ? row.netPnL : row.displayValue,
                            displayFormat,
                            currency,
                            { signed: true }
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );

      case 'weekday':
        return (
          <section key={id} className="mp-surface border mp-border rounded-xl p-5 flex flex-col gap-3">
            <h3 className="text-sm font-semibold mp-text">Performance by Weekday</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byWeekday} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-border-subtle)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: 'var(--mp-text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                  />
                  <ReferenceLine y={0} stroke="var(--mp-border)" />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: unknown) => [
                      formatMetricValue(Number(val), displayFormat, currency, { signed: true }),
                      'Result',
                    ]}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={32}>
                    {byWeekday.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={entry.value >= 0 ? 'var(--mp-green)' : 'var(--mp-red)'}
                        fillOpacity={entry.trades > 0 ? 0.88 : 0.16}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        );

      case 'session':
        return (
          <section key={id} className="mp-surface border mp-border rounded-xl p-5 flex flex-col gap-3">
            <h3 className="text-sm font-semibold mp-text">Performance by Session</h3>
            {bySession.length === 0 ? (
              <p className="text-xs mp-faint py-6 text-center">Add entry times to your trades to analyze sessions.</p>
            ) : (
              <div className="space-y-2.5 pt-1">
                {bySession.map((s) => (
                  <div key={s.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-medium mp-text">{s.label}</span>
                      <div className="flex items-center gap-3">
                        <span className="mp-faint text-[11px]">{s.trades} · {s.winRate}%</span>
                        <span
                          className={`font-mono font-semibold ${
                            s.netPnL > 0 ? 'mp-green' : s.netPnL < 0 ? 'mp-red' : 'mp-neutral'
                          }`}
                        >
                          {formatMetricValue(
                            displayFormat === 'currency' ? s.netPnL : s.displayValue,
                            displayFormat,
                            currency,
                            { signed: true }
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full mp-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(8, s.winRate))}%`,
                          backgroundColor: s.netPnL >= 0 ? 'var(--mp-green)' : 'var(--mp-red)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case 'direction':
        return (
          <section key={id} className="mp-surface border mp-border rounded-xl p-5 flex flex-col gap-4">
            <h3 className="text-sm font-semibold mp-text">Long vs Short &amp; R Distribution</h3>
            <div className="grid grid-cols-2 gap-3 pb-3 border-b mp-border-subtle">
              {[
                { label: 'Long', data: longShort.long },
                { label: 'Short', data: longShort.short },
              ].map((side) => (
                <div key={side.label} className="rounded-lg mp-elevated p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium mp-muted">{side.label}</span>
                    <span className="font-mono mp-faint tabular-nums">{side.data?.trades ?? 0} trades</span>
                  </div>
                  <p
                    className={`text-sm font-mono font-semibold tabular-nums ${
                      (side.data?.netPnL ?? 0) > 0
                        ? 'mp-green'
                        : (side.data?.netPnL ?? 0) < 0
                          ? 'mp-red'
                          : 'mp-neutral'
                    }`}
                  >
                    {side.data
                      ? formatMetricValue(
                          displayFormat === 'currency' ? side.data.netPnL : side.data.displayValue,
                          displayFormat,
                          currency,
                          { signed: true }
                        )
                      : '—'}
                  </p>
                  <p className="text-[10px] mp-faint tabular-nums">
                    Win rate: {side.data ? `${side.data.winRate}%` : '—'}
                  </p>
                </div>
              ))}
            </div>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rDist} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <XAxis dataKey="bucket" tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Trades" radius={[4, 4, 0, 0]} maxBarSize={28}>
                    {rDist.map((b) => (
                      <Cell
                        key={b.bucket}
                        fill={b.bucket.includes('-') || b.bucket.includes('≤') ? 'var(--mp-red)' : 'var(--mp-green)'}
                        fillOpacity={b.count > 0 ? 0.85 : 0.15}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        );

      case 'discipline': {
        const totalRated = stats.followedCount + stats.minorDeviations + stats.ruleBreaks;
        const pct = (n: number) => (totalRated > 0 ? Math.round((n / totalRated) * 100) : 0);
        return (
          <section key={id} className="mp-surface border mp-border rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold mp-text">Execution &amp; Rule Adherence</h3>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-[11px] mp-green hover:underline cursor-pointer"
              >
                Deep dive →
              </button>
            </div>
            {totalRated === 0 ? (
              <p className="text-xs mp-faint py-6 text-center">Rate rule adherence on your trade pages to surface mistake patterns.</p>
            ) : (
              <div className="space-y-3 pt-1">
                {[
                  { label: 'Followed plan', count: stats.followedCount, p: pct(stats.followedCount), color: 'var(--mp-green)' },
                  { label: 'Minor deviation', count: stats.minorDeviations, p: pct(stats.minorDeviations), color: 'var(--mp-neutral)' },
                  { label: 'Rule break', count: stats.ruleBreaks, p: pct(stats.ruleBreaks), color: 'var(--mp-red)' },
                ].map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="mp-muted">{item.label}</span>
                      <span className="font-mono mp-text">{item.count} ({item.p}%)</span>
                    </div>
                    <div className="h-1.5 rounded-full mp-surface-2 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${item.p}%`, backgroundColor: item.color }} />
                    </div>
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t mp-border-subtle text-xs">
                  <div>
                    <p className="mp-faint text-[11px]">Disciplined losses</p>
                    <p className="font-mono font-semibold mp-green tabular-nums">{stats.disciplinedLosses}</p>
                  </div>
                  <div>
                    <p className="mp-faint text-[11px]">Profitable rule breaks</p>
                    <p className="font-mono font-semibold mp-red tabular-nums">{stats.profitableRuleBreaks}</p>
                  </div>
                </div>
              </div>
            )}
          </section>
        );
      }

      case 'recent':
        return (
          <section key={id} className="mp-surface border mp-border rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold mp-text">Recent Journal Activity</h3>
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="text-[11px] mp-green hover:underline cursor-pointer"
              >
                Open journal →
              </button>
            </div>
            {recentEntries.length === 0 ? (
              <p className="text-xs mp-faint py-6 text-center">No entries yet in this filter window.</p>
            ) : (
              <div className="divide-y mp-border-subtle">
                {recentEntries.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => onOpenEntry(e.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:mp-surface-2/60 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium mp-text truncate">
                        {e.instrument ? `${e.instrument} · ` : ''}
                        {e.title || 'Untitled page'}
                      </p>
                      <p className="text-[11px] mp-faint tabular-nums">
                        {e.date} · {e.accountType} {e.entryType === 'trade' ? `· ${e.outcome || 'Open'}` : `· ${e.entryType}`}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                        e.entryType !== 'trade' || !isClosedTrade(e)
                          ? 'mp-faint'
                          : netRealised(e) > 0
                            ? 'mp-green'
                            : netRealised(e) < 0
                              ? 'mp-red'
                              : 'mp-neutral'
                      }`}
                    >
                      {e.entryType === 'trade' && isClosedTrade(e)
                        ? formatMetricValue(netRealised(e), displayFormat === 'privacy' ? 'privacy' : 'currency', currency, { signed: true })
                        : 'Note'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        );
    }
  };

  return (
    <div className="h-full overflow-y-auto mp-doodle-bg">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-5">
        {/* Top Filter & Control Bar */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pb-4 border-b mp-border-subtle">
          <div>
            <h1 className="text-xl font-semibold tracking-tight mp-text">Performance Dashboard</h1>
            <p className="text-xs mp-muted mt-0.5">
              {accountFilter === 'Combined'
                ? 'Combined Live + Demo view'
                : `${accountFilter} account only`}{' '}
              · {stats.totalClosed} closed {stats.totalClosed === 1 ? 'trade' : 'trades'}
              {stats.totalOpen > 0 ? ` · ${stats.totalOpen} open` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date range */}
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
              className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              aria-label="Date range"
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            {/* Instrument */}
            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              aria-label="Filter by instrument"
            >
              <option value="All">All instruments</option>
              {instruments.map((inst) => (
                <option key={inst} value={inst}>
                  {inst}
                </option>
              ))}
            </select>

            {/* Strategy */}
            <select
              value={strategyFilter}
              onChange={(e) => setStrategyFilter(e.target.value)}
              className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
              aria-label="Filter by strategy"
            >
              <option value="All">All strategies</option>
              {strategies.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* Display Format Switcher */}
            <div className="flex items-center rounded-lg border mp-border mp-input p-0.5" role="group" aria-label="Display format">
              {FORMAT_OPTIONS.map((opt) => {
                const active = displayFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDisplayFormat(opt.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'mp-green-bg mp-green' : 'mp-muted hover:mp-text'
                    }`}
                    title={opt.id === 'privacy' ? 'Mask sensitive account values' : `Display in ${opt.label}`}
                  >
                    {opt.id === 'privacy' && (active ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />)}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setCustomiseOpen(true)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border mp-border mp-input text-xs mp-muted hover:mp-text cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Customise</span>
            </button>

            <button
              type="button"
              disabled={closedTrades.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border mp-border mp-input text-xs mp-muted hover:mp-text cursor-pointer disabled:opacity-45 whitespace-nowrap"
              title="Export filtered trades as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          </div>
        </div>

        {/* Empty State for Brand-New / Filtered-Empty Accounts */}
        {stats.totalClosed === 0 ? (
          <section className="mp-surface border mp-border rounded-2xl px-6 py-14 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl mp-green-bg flex items-center justify-center mx-auto">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold mp-text">No closed trades in this view yet</h2>
              <p className="text-xs mp-muted leading-relaxed">
                Log your trades in the Journal or widen your date/account filters above. Every chart, expectancy ratio, and calendar tile calculates strictly from your real saved entries.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold mp-green-deep hover:opacity-90 cursor-pointer"
              >
                <span>Open Journal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDateRange('all')}
                className="px-4 py-2 rounded-lg border mp-border mp-input text-xs mp-text hover:mp-surface-2 cursor-pointer"
              >
                Show all time
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Compact Hairline-Divided Performance Summary Strip */}
            <section className="mp-surface border mp-border rounded-xl overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 divide-y sm:divide-y-0 xl:divide-x mp-border-subtle">
                <button
                  type="button"
                  onClick={() => drillToTrades({ tab: 'all' })}
                  className="p-4 text-left hover:mp-surface-2/40 transition-colors cursor-pointer"
                >
                  <p className="text-[11px] mp-faint font-medium">Net P&amp;L</p>
                  <p
                    className={`text-lg font-semibold font-mono tabular-nums mt-1 ${
                      displayFormat === 'privacy'
                        ? 'mp-text'
                        : isPositiveNet
                          ? 'mp-green'
                          : isNegativeNet
                            ? 'mp-red'
                            : 'mp-neutral'
                    }`}
                  >
                    {formatMetricValue(stats.displayTotal, displayFormat, currency, { signed: true })}
                  </p>
                </button>

                <div className="p-4">
                  <p className="text-[11px] mp-faint font-medium">Win Rate</p>
                  <p className="text-lg font-semibold font-mono tabular-nums mp-text mt-1">
                    {stats.winRate !== null ? `${stats.winRate.toFixed(1)}%` : '—'}
                  </p>
                  <div className="mt-1.5 h-1.5 w-full rounded-full mp-surface-2 overflow-hidden flex">
                    <div
                      style={{
                        width: `${stats.winRate ?? 0}%`,
                        backgroundColor: 'var(--mp-green)',
                      }}
                    />
                    <div
                      style={{
                        width: `${stats.lossRate ?? 0}%`,
                        backgroundColor: 'var(--mp-red)',
                      }}
                    />
                  </div>
                </div>

                <div className="p-4">
                  <p className="text-[11px] mp-faint font-medium">Profit Factor</p>
                  <p className="text-lg font-semibold font-mono tabular-nums mp-text mt-1">
                    {stats.profitFactor !== null ? stats.profitFactor.toFixed(2) : '—'}
                  </p>
                  <p className="text-[10px] mp-faint mt-1 tabular-nums">
                    {stats.wins}W · {stats.losses}L · {stats.breakeven}BE
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-[11px] mp-faint font-medium">Expectancy</p>
                  <p
                    className={`text-lg font-semibold font-mono tabular-nums mt-1 ${
                      displayFormat === 'privacy'
                        ? 'mp-text'
                        : (stats.expectancy ?? 0) > 0
                          ? 'mp-green'
                          : (stats.expectancy ?? 0) < 0
                            ? 'mp-red'
                            : 'mp-neutral'
                    }`}
                  >
                    {displayFormat === 'privacy'
                      ? '••••'
                      : stats.expectancy !== null
                        ? formatCurrency(stats.expectancy, currency)
                        : '—'}
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-[11px] mp-faint font-medium">Avg Win / Loss</p>
                  <p className="text-sm font-semibold font-mono tabular-nums mt-1.5 flex items-center gap-1.5 flex-wrap">
                    <span className="mp-green">
                      {displayFormat === 'privacy' ? '•••' : stats.avgWin !== null ? formatCurrency(stats.avgWin, currency) : '—'}
                    </span>
                    <span className="mp-faint">/</span>
                    <span className="mp-red">
                      {displayFormat === 'privacy' ? '•••' : stats.avgLoss !== null ? formatCurrency(-stats.avgLoss, currency) : '—'}
                    </span>
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-[11px] mp-faint font-medium">Total Trades</p>
                  <p className="text-lg font-semibold font-mono tabular-nums mp-text mt-1">{stats.totalClosed}</p>
                  <p className="text-[10px] mp-faint mt-1 tabular-nums">
                    Best run: {stats.maxConsecutiveWins}W
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-[11px] mp-faint font-medium">Max Drawdown</p>
                  <p className="text-lg font-semibold font-mono tabular-nums mp-red mt-1">
                    {displayFormat === 'privacy'
                      ? '••••'
                      : formatMetricValue(
                          stats.maxDrawdownDisplay !== null ? -stats.maxDrawdownDisplay : null,
                          displayFormat,
                          currency
                        )}
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-[11px] mp-faint font-medium">Avg R</p>
                  <p
                    className={`text-lg font-semibold font-mono tabular-nums mt-1 ${
                      (stats.avgR ?? 0) > 0 ? 'mp-green' : (stats.avgR ?? 0) < 0 ? 'mp-red' : 'mp-neutral'
                    }`}
                  >
                    {stats.avgR !== null ? `${stats.avgR >= 0 ? '+' : ''}${stats.avgR.toFixed(2)}R` : '—'}
                  </p>
                </div>
              </div>

              {/* Separated Execution & Growth Bar */}
              <div className="px-4 py-2.5 border-t mp-border-subtle mp-elevated flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 tabular-nums">
                  <span className="mp-muted">
                    Rule adherence:{' '}
                    <strong className="font-mono mp-text">
                      {stats.ruleAdherencePct !== null ? `${stats.ruleAdherencePct}%` : '—'}
                    </strong>
                  </span>
                  <span className="mp-muted">
                    Checklist avg:{' '}
                    <strong className="font-mono mp-text">
                      {stats.avgChecklistPct !== null ? `${stats.avgChecklistPct}%` : '—'}
                    </strong>
                  </span>
                  <span className="mp-muted">
                    Disciplined losses:{' '}
                    <strong className="font-mono mp-green">{stats.disciplinedLosses}</strong>
                  </span>
                  <span className="mp-muted">
                    Growth index:{' '}
                    <strong className="font-mono mp-text">
                      {typeof latestGrowth?.compositeScore === 'number'
                        ? `${Math.round(latestGrowth.compositeScore)}/100`
                        : '—'}
                    </strong>
                  </span>
                </div>
                {formatLabelNote && <span className="mp-faint italic">{formatLabelNote}</span>}
              </div>
            </section>

            {/* Asymmetric Main Row: Equity Curve / P&L Chart + Mini Trading Calendar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Primary Chart */}
              <section className="lg:col-span-8 mp-surface border mp-border rounded-xl p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold mp-text">
                      {chartMode === 'cumulative'
                        ? 'Cumulative Net P&L'
                        : chartMode === 'drawdown'
                          ? 'Drawdown Curve'
                          : chartMode === 'weekly'
                            ? 'Weekly Net P&L'
                            : chartMode === 'monthly'
                              ? 'Monthly Net P&L'
                              : 'Daily Net P&L'}
                    </h2>
                    <p className="text-[11px] mp-faint">Click a data point to review that day&apos;s trades</p>
                  </div>
                  <div className="flex flex-wrap items-center rounded-lg border mp-border mp-input p-0.5">
                    {(
                      [
                        { id: 'cumulative', label: 'Cumulative' },
                        { id: 'daily', label: 'Daily' },
                        { id: 'weekly', label: 'Weekly' },
                        { id: 'monthly', label: 'Monthly' },
                        { id: 'drawdown', label: 'Drawdown' },
                      ] as { id: MainChartMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setChartMode(m.id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          chartMode === m.id ? 'mp-green-bg mp-green' : 'mp-muted hover:mp-text'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {displayFormat === 'privacy' ? (
                  <div className="h-[300px] flex items-center justify-center rounded-lg mp-elevated text-xs mp-muted">
                    Chart values masked in privacy mode. Switch display format to reveal.
                  </div>
                ) : chartData.length === 0 ? (
                  <div className="h-[300px] flex items-center justify-center rounded-lg mp-elevated text-xs mp-muted">
                    Not enough {displayFormat.toUpperCase()} data for the selected trades.
                  </div>
                ) : (
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      {chartMode === 'cumulative' || chartMode === 'drawdown' ? (
                        <AreaChart
                          data={chartData}
                          margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
                          onClick={(state) => {
                            const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                            const pt = idx >= 0 ? chartData[idx] : undefined;
                            if (pt?.date) drillToTrades({ tab: 'day', date: pt.date });
                          }}
                        >
                          <defs>
                            <linearGradient id="tmMainGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop
                                offset="5%"
                                stopColor={
                                  chartMode === 'drawdown' || !mainSeriesPositive
                                    ? 'var(--mp-red)'
                                    : 'var(--mp-green)'
                                }
                                stopOpacity={0.28}
                              />
                              <stop
                                offset="95%"
                                stopColor={
                                  chartMode === 'drawdown' || !mainSeriesPositive
                                    ? 'var(--mp-red)'
                                    : 'var(--mp-green)'
                                }
                                stopOpacity={0.01}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-border-subtle)" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fill: 'var(--mp-text-faint)', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fill: 'var(--mp-text-faint)', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                          />
                          <ReferenceLine y={0} stroke="var(--mp-border)" />
                          <Tooltip
                            contentStyle={tooltipStyle}
                            formatter={(val: unknown) => [
                              formatMetricValue(Number(val), displayFormat, currency, { signed: true }),
                              chartMode === 'drawdown' ? 'Drawdown' : 'Cumulative',
                            ]}
                          />
                          <Area
                            type="monotone"
                            dataKey={chartMode === 'drawdown' ? 'drawdown' : 'cumulative'}
                            stroke={
                              chartMode === 'drawdown' || !mainSeriesPositive
                                ? 'var(--mp-red)'
                                : 'var(--mp-green)'
                            }
                            strokeWidth={2}
                            fill="url(#tmMainGrad)"
                            activeDot={{ r: 4, strokeWidth: 0 }}
                          />
                        </AreaChart>
                      ) : (
                        <BarChart
                          data={chartData}
                          margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
                          onClick={(state) => {
                            const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                            const pt = idx >= 0 ? chartData[idx] : undefined;
                            if (pt?.date) drillToTrades({ tab: 'day', date: pt.date });
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-border-subtle)" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fill: 'var(--mp-text-faint)', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fill: 'var(--mp-text-faint)', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                          />
                          <ReferenceLine y={0} stroke="var(--mp-border)" />
                          <Tooltip
                            contentStyle={tooltipStyle}
                            formatter={(val: unknown) => [
                              formatMetricValue(Number(val), displayFormat, currency, { signed: true }),
                              'Period P&L',
                            ]}
                          />
                          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36}>
                            {chartData.map((row) => (
                              <Cell
                                key={row.key}
                                fill={row.value >= 0 ? 'var(--mp-green)' : 'var(--mp-red)'}
                                fillOpacity={0.9}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              {/* Mini Interactive Trading Calendar Preview */}
              <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CalendarDays className="w-4 h-4 mp-green shrink-0" />
                      <h2 className="text-sm font-semibold mp-text truncate">{monthLabel}</h2>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        className="p-1 rounded-md mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
                        aria-label="Previous month"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        className="p-1 rounded-md mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
                        aria-label="Next month"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium mp-faint">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                      <span key={i}>{d}</span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {calCells.map((iso, i) => {
                      if (!iso) return <div key={`empty-${i}`} className="aspect-square" />;
                      const dayNum = Number(iso.slice(8, 10));
                      const rec = calMap.get(iso);
                      const isPos = rec && rec.pnl > 0;
                      const isNeg = rec && rec.pnl < 0;
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => drillToTrades({ tab: 'day', date: iso })}
                          title={
                            rec
                              ? `${iso}: ${displayFormat === 'privacy' ? '••••' : formatCurrency(rec.pnl, currency)} (${rec.count} trades)`
                              : iso
                          }
                          className={`aspect-square rounded-lg flex flex-col items-center justify-center border text-[11px] tabular-nums transition-transform hover:scale-105 cursor-pointer ${
                            isPos
                              ? 'mp-green-bg mp-green-border font-semibold'
                              : isNeg
                                ? 'mp-red-bg mp-red-border font-semibold'
                                : rec
                                  ? 'mp-surface-2 mp-border mp-text'
                                  : 'border-transparent mp-muted hover:mp-surface-2/60'
                          }`}
                        >
                          <span>{dayNum}</span>
                          {rec && <span className="text-[8px] opacity-80 leading-none">{rec.count}t</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="w-full py-2 text-xs font-medium rounded-lg mp-elevated hover:mp-surface-2 mp-text transition-colors cursor-pointer"
                >
                  Open full calendar &amp; companion →
                </button>
              </section>
            </div>

            {/* Customisable Supporting Analytics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {widgets.filter((w) => w.visible).map((w) => renderWidget(w.id))}
            </div>
          </>
        )}
      </div>

      {/* Customise Dashboard Layout Drawer */}
      {customiseOpen && (
        <div className="fixed inset-0 z-[105] flex justify-end">
          <div className="mp-backdrop-enter flex-1 bg-black/50" onClick={() => setCustomiseOpen(false)} />
          <div className="mp-panel-enter w-full max-w-xs mp-sidebar border-l mp-border h-full flex flex-col mp-shadow">
            <div className="px-5 py-4 border-b mp-border-subtle flex items-center justify-between">
              <h2 className="text-sm font-semibold mp-text">Customise Dashboard</h2>
              <button
                type="button"
                onClick={() => setCustomiseOpen(false)}
                className="p-1 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
                aria-label="Close customise drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <p className="text-[11px] mp-faint mb-3">
                Toggle widgets on or off and reorder how analytics appear below the main chart.
              </p>
              {widgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg mp-surface border mp-border-subtle text-xs"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={w.visible}
                      onChange={() => toggleWidget(w.id)}
                      className="accent-emerald-600 cursor-pointer"
                    />
                    <span className="truncate mp-text">{w.label}</span>
                  </label>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveWidget(idx, -1)}
                      className="p-1 rounded mp-muted hover:mp-text disabled:opacity-30 cursor-pointer"
                      aria-label={`Move ${w.label} up`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === widgets.length - 1}
                      onClick={() => moveWidget(idx, 1)}
                      className="p-1 rounded mp-muted hover:mp-text disabled:opacity-30 cursor-pointer"
                      aria-label={`Move ${w.label} down`}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t mp-border-subtle">
              <button
                type="button"
                onClick={() => updateWidgets(DEFAULT_WIDGETS)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border mp-border mp-input text-xs mp-text hover:mp-surface-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore default layout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
