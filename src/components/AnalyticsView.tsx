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
import { useApp } from '../contexts/AppContext';
import type { DisplayFormat } from '../types/mindpip';
import type { TradesInitialFilter } from './TradesView';
import { formatCurrency } from '../lib/format';
import {
  DATE_RANGE_OPTIONS,
  SESSION_ORDER,
  WEEKDAY_ORDER,
  buildEmotionOutcomeSummary,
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

interface AnalyticsViewProps {
  onOpenTrades?: (filter?: TradesInitialFilter) => void;
}

export function AnalyticsView({ onOpenTrades }: AnalyticsViewProps) {
  const { entries, checkIns, accountFilter, preferences } = useApp();
  const currency = preferences?.currency || 'USD';

  const [dateRange, setDateRange] = useState<DateRangePreset>('all');
  const [instrumentFilter, setInstrumentFilter] = useState('All');
  const [strategyFilter, setStrategyFilter] = useState('All');
  const [directionFilter, setDirectionFilter] = useState('All');
  const [displayFormat, setDisplayFormat] = useState<DisplayFormat>('currency');

  const instruments = useMemo(
    () => Array.from(new Set(entries.map((e) => e.instrument).filter(Boolean) as string[])).sort(),
    [entries]
  );
  const strategies = useMemo(
    () => Array.from(new Set(entries.map((e) => e.strategyName).filter(Boolean) as string[])).sort(),
    [entries]
  );

  const scopedTrades = useMemo(
    () =>
      entries.filter((e) => {
        if (e.entryType !== 'trade') return false;
        if (e.accountType === 'Backtest') return false;
        if (accountFilter !== 'Combined' && e.accountType !== accountFilter) return false;
        if (!isInDateRange(e.date, dateRange)) return false;
        if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) return false;
        if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) return false;
        if (directionFilter !== 'All' && e.direction !== directionFilter) return false;
        return true;
      }),
    [entries, accountFilter, dateRange, instrumentFilter, strategyFilter, directionFilter]
  );

  const closedTrades = useMemo(() => scopedTrades.filter(isClosedTrade), [scopedTrades]);
  const stats = useMemo(
    () => computeTradeStats(closedTrades, scopedTrades, displayFormat),
    [closedTrades, scopedTrades, displayFormat]
  );

  const equitySeries = useMemo(
    () => buildEquitySeries(closedTrades, 'daily', displayFormat),
    [closedTrades, displayFormat]
  );

  const byStrategy = useMemo(
    () =>
      buildGroupBreakdown(closedTrades, (t) => t.strategyName || 'Untagged', displayFormat).sort(
        (a, b) => b.trades - a.trades
      ),
    [closedTrades, displayFormat]
  );

  const byInstrument = useMemo(
    () =>
      buildGroupBreakdown(closedTrades, (t) => t.instrument || 'Unspecified', displayFormat).sort(
        (a, b) => Math.abs(b.netPnL) - Math.abs(a.netPnL)
      ),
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
    return SESSION_ORDER.filter((s) => map.has(s)).map((s) => map.get(s)!);
  }, [closedTrades, displayFormat]);

  const rDistribution = useMemo(() => buildRDistribution(closedTrades), [closedTrades]);
  const emotionCorrelations = useMemo(
    () => buildEmotionOutcomeSummary(closedTrades, checkIns),
    [closedTrades, checkIns]
  );

  // Process vs Outcome 2×2 Matrix
  const matrix = useMemo(() => {
    const m = { goodWin: 0, goodLoss: 0, badWin: 0, badLoss: 0 };
    closedTrades.forEach((t) => {
      const followed = t.ruleAdherence === 'Followed';
      const broke = t.ruleAdherence === 'Rule Break' || t.ruleAdherence === 'Minor Deviation';
      if (followed && t.outcome === 'Win') m.goodWin++;
      else if (followed && t.outcome === 'Loss') m.goodLoss++;
      else if (broke && t.outcome === 'Win') m.badWin++;
      else if (broke && t.outcome === 'Loss') m.badLoss++;
    });
    return m;
  }, [closedTrades]);

  const tooltipStyle = {
    backgroundColor: 'var(--mp-elevated)',
    border: '1px solid var(--mp-border)',
    borderRadius: '10px',
    fontSize: '12px',
    color: 'var(--mp-text)',
  };

  return (
    <div className="h-full overflow-y-auto mp-doodle-bg">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-6">
        {/* Header & Filter Bar */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pb-4 border-b mp-border-subtle">
          <div>
            <h1 className="text-xl font-semibold tracking-tight mp-text">Analytics</h1>
            <p className="text-xs mp-muted mt-0.5">
              Financial metrics and process quality separated clearly · {stats.totalClosed} closed{' '}
              {stats.totalClosed === 1 ? 'trade' : 'trades'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
              className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
            >
              {DATE_RANGE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
            >
              <option value="All">All instruments</option>
              {instruments.map((inst) => (
                <option key={inst} value={inst}>{inst}</option>
              ))}
            </select>
            <select
              value={strategyFilter}
              onChange={(e) => setStrategyFilter(e.target.value)}
              className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
            >
              <option value="All">All strategies</option>
              {strategies.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={directionFilter}
              onChange={(e) => setDirectionFilter(e.target.value)}
              className="h-8 px-2.5 text-xs rounded-lg border mp-border mp-input mp-text cursor-pointer"
            >
              <option value="All">Long &amp; Short</option>
              <option value="Long">Long only</option>
              <option value="Short">Short only</option>
            </select>
            <div className="flex items-center rounded-lg border mp-border mp-input p-0.5">
              {(['currency', 'percent', 'r', 'pips', 'privacy'] as DisplayFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setDisplayFormat(f)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                    displayFormat === f ? 'mp-green-bg mp-green' : 'mp-muted hover:mp-text'
                  }`}
                >
                  {f === 'currency' ? '$' : f === 'percent' ? '%' : f === 'r' ? 'R' : f === 'pips' ? 'Pips' : 'Hide'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {stats.totalClosed === 0 ? (
          <div className="mp-surface border mp-border rounded-2xl p-12 text-center space-y-2">
            <p className="text-sm font-semibold mp-text">No closed trades match this filter</p>
            <p className="text-xs mp-muted">Close trades in your Journal or widen the filter criteria above.</p>
          </div>
        ) : (
          <>
            {/* Financial Metrics Strip */}
            <section className="mp-surface border mp-border rounded-xl grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 divide-y sm:divide-y-0 xl:divide-x mp-border-subtle">
              {[
                { label: 'Net P&L', val: formatMetricValue(stats.displayTotal, displayFormat, currency, { signed: true }), tone: stats.netPnL > 0 ? 'mp-green' : stats.netPnL < 0 ? 'mp-red' : 'mp-neutral' },
                { label: 'Profit Factor', val: stats.profitFactor !== null ? stats.profitFactor.toFixed(2) : '—', tone: 'mp-text' },
                { label: 'Expectancy', val: displayFormat === 'privacy' ? '••••' : stats.expectancy !== null ? formatCurrency(stats.expectancy, currency) : '—', tone: (stats.expectancy ?? 0) >= 0 ? 'mp-green' : 'mp-red' },
                { label: 'Win Rate', val: stats.winRate !== null ? `${stats.winRate.toFixed(1)}%` : '—', tone: 'mp-text' },
                { label: 'Max Drawdown', val: displayFormat === 'privacy' ? '••••' : formatMetricValue(stats.maxDrawdownDisplay !== null ? -stats.maxDrawdownDisplay : null, displayFormat, currency), tone: 'mp-red' },
                { label: 'Recovery Factor', val: stats.recoveryFactor !== null ? stats.recoveryFactor.toFixed(2) : '—', tone: 'mp-text' },
                { label: 'Avg R', val: stats.avgR !== null ? `${stats.avgR >= 0 ? '+' : ''}${stats.avgR.toFixed(2)}R` : '—', tone: (stats.avgR ?? 0) >= 0 ? 'mp-green' : 'mp-red' },
                { label: 'Best / Worst Run', val: `${stats.maxConsecutiveWins}W / ${stats.maxConsecutiveLosses}L`, tone: 'mp-text' },
              ].map((m) => (
                <div key={m.label} className="p-4">
                  <p className="text-[11px] mp-faint">{m.label}</p>
                  <p className={`text-base font-mono font-semibold tabular-nums mt-1 ${displayFormat === 'privacy' ? 'mp-text' : m.tone}`}>
                    {m.val}
                  </p>
                </div>
              ))}
            </section>

            {/* Drawdown & R-Distribution Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-7 mp-surface border mp-border rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold mp-text">Equity Drawdown Profile</h2>
                {displayFormat === 'privacy' ? (
                  <p className="h-56 flex items-center justify-center text-xs mp-muted">Masked in privacy mode.</p>
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={equitySeries} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                        <defs>
                          <linearGradient id="tmDdGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--mp-red)" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="var(--mp-red)" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-border-subtle)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis
                          tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)}
                        />
                        <ReferenceLine y={0} stroke="var(--mp-border)" />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Area type="monotone" dataKey="drawdown" name="Drawdown" stroke="var(--mp-red)" strokeWidth={2} fill="url(#tmDdGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <section className="lg:col-span-5 mp-surface border mp-border rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold mp-text">R-Multiple Distribution</h2>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rDistribution} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-border-subtle)" vertical={false} />
                      <XAxis dataKey="bucket" tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" name="Trades" radius={[4, 4, 0, 0]} maxBarSize={34}>
                        {rDistribution.map((b) => (
                          <Cell
                            key={b.bucket}
                            fill={b.bucket.includes('-') || b.bucket.includes('≤') ? 'var(--mp-red)' : 'var(--mp-green)'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>

            {/* Process vs Outcome Matrix + Weekday + Session */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 space-y-3">
                <div>
                  <h2 className="text-sm font-semibold mp-text">Process vs Outcome Matrix</h2>
                  <p className="text-[11px] mp-faint">Separates luck from disciplined execution</p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div className="rounded-lg mp-green-bg border mp-green-border p-3.5">
                    <p className="text-xl font-mono font-semibold tabular-nums">{matrix.goodWin}</p>
                    <p className="text-[11px] font-medium mt-0.5">Followed · Win</p>
                  </div>
                  <div className="rounded-lg mp-elevated border mp-border-subtle p-3.5">
                    <p className="text-xl font-mono font-semibold tabular-nums mp-text">{matrix.goodLoss}</p>
                    <p className="text-[11px] mp-muted mt-0.5">Disciplined Loss</p>
                  </div>
                  <div className="rounded-lg mp-elevated border mp-border-subtle p-3.5">
                    <p className="text-xl font-mono font-semibold tabular-nums mp-red">{matrix.badWin}</p>
                    <p className="text-[11px] mp-muted mt-0.5">Rule Break · Win</p>
                  </div>
                  <div className="rounded-lg mp-red-bg border mp-red-border p-3.5">
                    <p className="text-xl font-mono font-semibold tabular-nums">{matrix.badLoss}</p>
                    <p className="text-[11px] font-medium mt-0.5">Rule Break · Loss</p>
                  </div>
                </div>
              </section>

              <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold mp-text">By Weekday</h2>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byWeekday} margin={{ top: 8, right: 4, left: -14, bottom: 0 }}>
                      <XAxis dataKey="label" tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--mp-text-faint)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatAxisValue(Number(v), displayFormat, currency)} />
                      <ReferenceLine y={0} stroke="var(--mp-border)" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={28}>
                        {byWeekday.map((d) => (
                          <Cell key={d.label} fill={d.value >= 0 ? 'var(--mp-green)' : 'var(--mp-red)'} fillOpacity={d.trades > 0 ? 0.9 : 0.14} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="lg:col-span-4 mp-surface border mp-border rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold mp-text">By Session</h2>
                {bySession.length === 0 ? (
                  <p className="text-xs mp-faint py-8 text-center">Add trade entry times to break down sessions.</p>
                ) : (
                  <div className="space-y-2.5">
                    {bySession.map((s) => (
                      <div key={s.label} className="flex items-center justify-between text-xs py-1 border-b mp-border-subtle last:border-0">
                        <div>
                          <p className="font-medium mp-text">{s.label}</p>
                          <p className="text-[10px] mp-faint tabular-nums">{s.trades} trades · {s.winRate}% win</p>
                        </div>
                        <span className={`font-mono font-semibold tabular-nums ${s.netPnL >= 0 ? 'mp-green' : 'mp-red'}`}>
                          {formatMetricValue(displayFormat === 'currency' ? s.netPnL : s.displayValue, displayFormat, currency, { signed: true })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Strategy & Instrument Comparison Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="mp-surface border mp-border rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold mp-text">Strategy Comparison</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b mp-border-subtle text-[10px] uppercase mp-faint">
                        <th className="py-2 text-left font-medium">Strategy</th>
                        <th className="py-2 text-right font-medium">n</th>
                        <th className="py-2 text-right font-medium">Win%</th>
                        <th className="py-2 text-right font-medium">PF</th>
                        <th className="py-2 text-right font-medium">Avg R</th>
                        <th className="py-2 text-right font-medium">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y mp-border-subtle">
                      {byStrategy.map((r) => (
                        <tr
                          key={r.label}
                          onClick={() => onOpenTrades?.({ tab: 'all', strategy: r.label })}
                          className="hover:mp-surface-2/60 cursor-pointer"
                        >
                          <td className="py-2.5 pr-2 font-medium mp-text truncate max-w-[140px]">{r.label}</td>
                          <td className="py-2.5 text-right font-mono mp-muted tabular-nums">{r.trades}</td>
                          <td className="py-2.5 text-right font-mono mp-muted tabular-nums">{r.winRate}%</td>
                          <td className="py-2.5 text-right font-mono mp-muted tabular-nums">{r.profitFactor !== null ? r.profitFactor.toFixed(2) : '—'}</td>
                          <td className="py-2.5 text-right font-mono mp-muted tabular-nums">{r.avgR !== null ? `${r.avgR >= 0 ? '+' : ''}${r.avgR}R` : '—'}</td>
                          <td className={`py-2.5 pl-2 text-right font-mono font-semibold tabular-nums ${r.netPnL >= 0 ? 'mp-green' : 'mp-red'}`}>
                            {formatMetricValue(displayFormat === 'currency' ? r.netPnL : r.displayValue, displayFormat, currency, { signed: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="mp-surface border mp-border rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold mp-text">Instrument Breakdown</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b mp-border-subtle text-[10px] uppercase mp-faint">
                        <th className="py-2 text-left font-medium">Instrument</th>
                        <th className="py-2 text-right font-medium">n</th>
                        <th className="py-2 text-right font-medium">Win%</th>
                        <th className="py-2 text-right font-medium">Adh%</th>
                        <th className="py-2 text-right font-medium">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y mp-border-subtle">
                      {byInstrument.map((r) => (
                        <tr
                          key={r.label}
                          onClick={() => onOpenTrades?.({ tab: 'all', instrument: r.label })}
                          className="hover:mp-surface-2/60 cursor-pointer"
                        >
                          <td className="py-2.5 pr-2 font-medium mp-text">{r.label}</td>
                          <td className="py-2.5 text-right font-mono mp-muted tabular-nums">{r.trades}</td>
                          <td className="py-2.5 text-right font-mono mp-muted tabular-nums">{r.winRate}%</td>
                          <td className="py-2.5 text-right font-mono mp-muted tabular-nums">{r.adherencePct !== null ? `${r.adherencePct}%` : '—'}</td>
                          <td className={`py-2.5 pl-2 text-right font-mono font-semibold tabular-nums ${r.netPnL >= 0 ? 'mp-green' : 'mp-red'}`}>
                            {formatMetricValue(displayFormat === 'currency' ? r.netPnL : r.displayValue, displayFormat, currency, { signed: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            {/* Emotion & Psychology Correlation Panel */}
            <section className="mp-surface border mp-border rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold mp-text">Emotion &amp; State Observations</h2>
                <p className="text-[11px] mp-faint">Correlation only — small samples (n) are not proof of causation</p>
              </div>
              {emotionCorrelations.length === 0 ? (
                <p className="text-xs mp-faint py-4">
                  Log emotional states before trades or in Psychology check-ins to surface state patterns.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {emotionCorrelations.map((row) => (
                    <div key={row.mood} className="rounded-lg mp-elevated p-3 space-y-1">
                      <p className="text-xs font-semibold mp-text truncate capitalize">{row.mood}</p>
                      <p className="text-[11px] mp-muted tabular-nums">n={row.trades} · {row.winRate}% win</p>
                      <p className="text-[10px] font-mono mp-faint tabular-nums">
                        Adherence: {row.adherencePct !== null ? `${row.adherencePct}%` : '—'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
