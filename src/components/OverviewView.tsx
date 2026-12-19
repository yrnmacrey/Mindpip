import { useMemo, type CSSProperties } from 'react';
import { ArrowRight, Plus, CalendarDays, Brain, MessageSquare, TrendingUp } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { useApp } from '../contexts/AppContext';
import type { AccountFilter, NavSection } from '../types/mindpip';
import { calculateGrowthIndex } from '../lib/growthIndex';
import { formatMoney, netRealised, formatShortDate } from '../lib/format';

interface OverviewViewProps {
  onNavigate: (nav: NavSection) => void;
  onOpenEntry: (id: string) => void;
}

export function OverviewView({ onNavigate, onOpenEntry }: OverviewViewProps) {
  const { entries, checkIns, growthSnapshots, accountFilter, setAccountFilter, theme, preferences } = useApp();
  const currency = preferences?.currency || 'USD';

  const filteredTrades = useMemo(() => {
    return entries.filter((e) => {
      if (e.entryType !== 'trade') return false;
      if (accountFilter === 'Combined') return true;
      return e.accountType === accountFilter;
    });
  }, [entries, accountFilter]);

  const metrics = useMemo(() => {
    const closed = filteredTrades.filter((t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome));
    const open = filteredTrades.filter((t) => t.outcome === 'Open');
    const realised = closed.reduce((acc, t) => acc + netRealised(t), 0);
    const unrealised = open.reduce((acc, t) => acc + (t.unrealisedPnL || 0), 0);
    const rated = filteredTrades.filter((t) => t.ruleAdherence && t.ruleAdherence !== 'Unrated');
    const followed = rated.filter((t) => t.ruleAdherence === 'Followed').length;
    const adherencePct = rated.length > 0 ? Math.round((followed / rated.length) * 100) : null;
    const profitableRuleBreaks = closed.filter((t) => t.outcome === 'Win' && t.ruleAdherence === 'Rule Break').length;
    const disciplinedLosses = closed.filter((t) => t.outcome === 'Loss' && t.ruleAdherence === 'Followed').length;
    return {
      totalTrades: filteredTrades.length,
      closedCount: closed.length,
      openCount: open.length,
      realised,
      unrealised,
      adherencePct,
      ratedCount: rated.length,
      profitableRuleBreaks,
      disciplinedLosses,
    };
  }, [filteredTrades]);

  const baselineScore = useMemo(() => {
    const sorted = [...growthSnapshots].sort((a, b) => a.date.localeCompare(b.date));
    return sorted[0]?.compositeScore ?? null;
  }, [growthSnapshots]);

  const growth = useMemo(
    () => calculateGrowthIndex(entries, checkIns, baselineScore),
    [entries, checkIns, baselineScore]
  );

  const equityCurve = useMemo(() => {
    const closed = filteredTrades
      .filter((t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome))
      .slice()
      .sort((a, b) => (a.date || '').localeCompare(b.date || '') || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

    let running = 0;
    return closed.map((t, idx) => {
      const tradeNet = netRealised(t);
      running += tradeNet;
      return {
        label: t.date ? formatShortDate(t.date) : `#${idx + 1}`,
        pair: t.instrument || t.title,
        cumulative: Number(running.toFixed(2)),
        tradeNet: Number(tradeNet.toFixed(2)),
      };
    });
  }, [filteredTrades]);

  const recentEntries = useMemo(() => entries.slice(0, 6), [entries]);
  const curvePositive = equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].cumulative >= 0 : true;
  const chartStroke = curvePositive ? '#089981' : theme === 'dark' ? '#f23645' : '#e0293a';
  const gridColor = theme === 'dark' ? '#2a2e39' : '#e0e3eb';
  const axisColor = theme === 'dark' ? '#787b86' : '#5d606b';
  const tooltipBg = theme === 'dark' ? '#151924' : '#ffffff';
  const tooltipText = theme === 'dark' ? '#d1d4dc' : '#131722';

  return (
    <div className="h-full overflow-y-auto mp-chart-bg px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b mp-border-subtle">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Overview</h1>
            <p className="text-sm mp-muted">
              A concise snapshot of process and activity. Your Journal remains the primary workspace.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center p-1 rounded-full mp-surface-2 text-xs">
              {(['Live', 'Demo', 'Combined'] as AccountFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAccountFilter(f)}
                  className={`px-3 py-1 rounded-full font-medium cursor-pointer whitespace-nowrap transition-all ${
                    accountFilter === f ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                  }`}
                >
                  {f === 'Combined' ? 'Combined (Live + Demo)' : f}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full mp-shadow-sm cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Open Journal</span>
            </button>
          </div>
        </div>

        {/* Process vs Financial Outcome — deliberately separated */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div style={{ '--mp-i': 0 } as CSSProperties} className="mp-stagger mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-1.5 hover:-translate-y-0.5 transition-transform duration-200">
            <p className="text-xs mp-muted">Growth Index (process only)</p>
            <p className="text-2xl font-mono font-semibold tabular-nums">
              {growth.compositeScore !== null ? `${growth.compositeScore}/100` : 'Unavailable'}
            </p>
            <p className="text-[11px] mp-faint">
              {growth.compositeScore !== null
                ? `${growth.confidenceLabel} confidence · ${growth.methodologyVersion}`
                : 'Insufficient evidence logged'}
            </p>
          </div>

          <div style={{ '--mp-i': 1 } as CSSProperties} className="mp-stagger mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-1.5 hover:-translate-y-0.5 transition-transform duration-200">
            <p className="text-xs mp-muted">Rule adherence ({accountFilter})</p>
            <p className="text-2xl font-mono font-semibold tabular-nums">
              {metrics.adherencePct !== null ? `${metrics.adherencePct}%` : '—'}
            </p>
            <p className="text-[11px] mp-faint">
              {metrics.ratedCount} rated trades · {metrics.disciplinedLosses} disciplined losses
            </p>
          </div>

          <div style={{ '--mp-i': 2 } as CSSProperties} className="mp-stagger mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-1.5 hover:-translate-y-0.5 transition-transform duration-200">
            <p className="text-xs mp-muted">Realised net P&amp;L ({accountFilter})</p>
            <p
              className={`text-2xl font-mono font-semibold tabular-nums ${
                metrics.realised > 0 ? 'mp-green' : metrics.realised < 0 ? 'mp-red' : 'mp-text'
              }`}
            >
              {metrics.closedCount > 0 ? formatMoney(metrics.realised, currency) : '—'}
            </p>
            <p className="text-[11px] mp-faint">
              {metrics.closedCount} closed trades · includes fees/swaps
            </p>
          </div>

          <div style={{ '--mp-i': 3 } as CSSProperties} className="mp-stagger mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-1.5 hover:-translate-y-0.5 transition-transform duration-200">
            <p className="text-xs mp-muted">Open unrealised ({accountFilter})</p>
            <p className="text-2xl font-mono font-semibold tabular-nums mp-text">
              {metrics.openCount > 0 ? formatMoney(metrics.unrealised, currency) : '—'}
            </p>
            <p className="text-[11px] mp-faint">
              {metrics.openCount} open · {metrics.profitableRuleBreaks} profitable rule-breaks
            </p>
          </div>
        </div>

        {/* Account separation notice if Combined selected */}
        {accountFilter === 'Combined' && (
          <div className="px-4 py-3 rounded-2xl mp-surface-2 text-xs mp-muted">
            Explicit combined view active: Live and Demo trades are totalled together. Switch back to <strong>Live</strong> or <strong>Demo</strong> for strict account separation.
          </div>
        )}

        {/* TradingView-styled Cumulative Realised Net P&L Curve */}
        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <TrendingUp className={`w-4 h-4 ${curvePositive ? 'mp-green' : 'mp-red'}`} />
              <div>
                <h2 className="text-sm font-semibold">Cumulative realised net P&amp;L ({accountFilter})</h2>
                <p className="text-[11px] mp-faint">Computed strictly from closed journal books, net of fees &amp; swaps.</p>
              </div>
            </div>
            {equityCurve.length > 0 && (
              <p className={`text-base font-mono font-semibold tabular-nums ${curvePositive ? 'mp-green' : 'mp-red'}`}>
                {formatMoney(equityCurve[equityCurve.length - 1].cumulative, currency)}
              </p>
            )}
          </div>

          {equityCurve.length === 0 ? (
            <div className="h-44 rounded-xl mp-surface-2/60 flex items-center justify-center px-4 text-center">
              <p className="text-xs mp-faint">
                Close a trade under <span className="mp-text font-medium">{accountFilter}</span> to plot your realised P&amp;L curve.
              </p>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={equityCurve} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mpEquityFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chartStroke} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={chartStroke} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={58} />
                  <ReferenceLine y={0} stroke={axisColor} strokeOpacity={0.4} strokeDasharray="2 2" />
                  <Tooltip
                    formatter={(val) => [formatMoney(Number(val), currency), 'Cumulative']}
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as { label?: string; pair?: string } | undefined;
                      return row ? `${row.label} · ${row.pair}` : '';
                    }}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: gridColor,
                      borderRadius: '10px',
                      fontSize: 12,
                      color: tooltipText,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke={chartStroke}
                    strokeWidth={2}
                    fill="url(#mpEquityFill)"
                    activeDot={{ r: 4, fill: chartStroke, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Recent entries + Quick actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent journal entries</h2>
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="text-xs mp-muted hover:mp-text inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open all</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {recentEntries.length === 0 ? (
              <div className="mp-surface border mp-border rounded-2xl p-9 text-center space-y-3 mp-shadow-sm">
                <p className="text-sm mp-muted">No entries logged yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('journal')}
                  className="px-4 py-2 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer"
                >
                  Open Journal to write your first page
                </button>
              </div>
            ) : (
              <div className="mp-surface border mp-border rounded-2xl overflow-hidden divide-y mp-border-subtle mp-shadow-sm">
                {recentEntries.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => onOpenEntry(e.id)}
                    className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:mp-surface-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{e.title}</p>
                      <p className="text-xs font-mono mp-faint mt-0.5">
                        {formatShortDate(e.date)} · {e.accountType.toUpperCase()}
                        {e.instrument ? ` · ${e.instrument}` : ''}
                        {e.ruleAdherence && e.ruleAdherence !== 'Unrated' ? ` · ${e.ruleAdherence}` : ''}
                      </p>
                    </div>
                    {e.entryType === 'trade' && e.outcome && e.outcome !== 'N/A' && (
                      <span
                        className={`text-xs font-mono shrink-0 ${
                          e.outcome === 'Win' ? 'mp-green' : e.outcome === 'Loss' ? 'mp-red' : 'mp-muted'
                        }`}
                      >
                        {e.outcome}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-sm font-semibold">Workspace shortcuts</h2>
            <div className="mp-surface border mp-border rounded-2xl overflow-hidden divide-y mp-border-subtle mp-shadow-sm">
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="w-full p-4 flex items-center justify-between text-left hover:mp-surface-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <CalendarDays className="w-4 h-4 mp-muted" />
                  <div>
                    <p className="text-xs font-semibold">Trading Calendar</p>
                    <p className="text-[11px] mp-faint">Daily net P&amp;L and no-trade days</p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 mp-faint" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('psychology')}
                className="w-full p-4 flex items-center justify-between text-left hover:mp-surface-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Brain className="w-4 h-4 mp-muted" />
                  <div>
                    <p className="text-xs font-semibold">Psychology check-in</p>
                    <p className="text-[11px] mp-faint">Mood, triggers, and Growth Index</p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 mp-faint" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('coach')}
                className="w-full p-4 flex items-center justify-between text-left hover:mp-surface-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <MessageSquare className="w-4 h-4 mp-muted" />
                  <div>
                    <p className="text-xs font-semibold">AI Coach audit</p>
                    <p className="text-[11px] mp-faint">Evidence-based accountability</p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 mp-faint" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
