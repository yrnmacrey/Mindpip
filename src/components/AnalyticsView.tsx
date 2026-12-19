import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { useApp } from '../contexts/AppContext';
import type { AccountFilter } from '../types/mindpip';
import { formatMoney, netRealised } from '../lib/format';

export function AnalyticsView() {
  const { entries, checkIns, accountFilter, setAccountFilter, theme, preferences } = useApp();
  const currency = preferences?.currency || 'USD';

  const axisColor = theme === 'dark' ? '#787b86' : '#5d606b';
  const gridColor = theme === 'dark' ? '#2a2e39' : '#e0e3eb';
  const green = '#089981';
  const red = theme === 'dark' ? '#f23645' : '#e0293a';
  const neutralBar = theme === 'dark' ? '#434651' : '#9598a1';
  const tooltipBg = theme === 'dark' ? '#151924' : '#ffffff';
  const tooltipText = theme === 'dark' ? '#d1d4dc' : '#131722';

  const trades = useMemo(() => {
    return entries.filter((e) => {
      if (e.entryType !== 'trade') return false;
      if (accountFilter !== 'Combined' && e.accountType !== accountFilter) return false;
      return true;
    });
  }, [entries, accountFilter]);

  const ruleData = useMemo(() => {
    const counts = { Followed: 0, 'Minor Deviation': 0, 'Rule Break': 0, Unrated: 0 };
    trades.forEach((t) => {
      const k = (t.ruleAdherence || 'Unrated') as keyof typeof counts;
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [trades]);

  const execData = useMemo(() => {
    const counts = { A: 0, B: 0, C: 0, D: 0, Unrated: 0 };
    trades.forEach((t) => {
      const k = (t.executionQuality || 'Unrated') as keyof typeof counts;
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [trades]);

  const matrix = useMemo(() => {
    const closed = trades.filter((t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome));
    return {
      goodWin: closed.filter((t) => t.outcome === 'Win' && t.ruleAdherence === 'Followed').length,
      badWin: closed.filter((t) => t.outcome === 'Win' && t.ruleAdherence === 'Rule Break').length,
      goodLoss: closed.filter((t) => t.outcome === 'Loss' && t.ruleAdherence === 'Followed').length,
      badLoss: closed.filter((t) => t.outcome === 'Loss' && t.ruleAdherence === 'Rule Break').length,
    };
  }, [trades]);

  const instrumentPnL = useMemo(() => {
    const closed = trades.filter((t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome));
    const map: Record<string, number> = {};
    closed.forEach((t) => {
      const key = t.instrument || 'Unspecified';
      map[key] = (map[key] || 0) + netRealised(t);
    });
    return Object.entries(map)
      .map(([instrument, net]) => ({ instrument, net: Number(net.toFixed(2)) }))
      .sort((a, b) => b.net - a.net);
  }, [trades]);

  const checklistAvg = useMemo(() => {
    const withChk = trades.filter((t) => t.checklistSnapshot && t.checklistSnapshot.items.length > 0);
    if (withChk.length === 0) return null;
    const sum = withChk.reduce((acc, t) => {
      const items = t.checklistSnapshot!.items;
      return acc + items.filter((i) => i.checked).length / items.length;
    }, 0);
    return Math.round((sum / withChk.length) * 100);
  }, [trades]);

  return (
    <div className="h-full overflow-y-auto mp-chart-bg px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Growth Analytics</h1>
            <p className="text-xs mp-muted">
              Execution and consistency metrics are presented separately from realised financial P&amp;L.
            </p>
          </div>
          <div className="inline-flex items-center p-1 rounded-full mp-surface-2 text-xs">
            {(['Live', 'Demo', 'Combined'] as AccountFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setAccountFilter(f)}
                className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-all ${
                  accountFilter === f ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                }`}
              >
                {f === 'Combined' ? 'Combined (Live + Demo)' : f}
              </button>
            ))}
          </div>
        </div>

        {/* Process vs Outcome 2x2 Matrix */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Process vs outcome matrix ({accountFilter})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm flex items-baseline justify-between border-l-2" style={{ borderLeftColor: 'var(--mp-green)' }}>
              <div>
                <p className="text-xs font-semibold mp-green">Good process · Win</p>
                <p className="text-[11px] mp-faint mt-0.5">Reinforce this execution</p>
              </div>
              <span className="text-2xl font-mono font-semibold tabular-nums">{matrix.goodWin}</span>
            </div>
            <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm flex items-baseline justify-between border-l-2" style={{ borderLeftColor: 'var(--mp-red)' }}>
              <div>
                <p className="text-xs font-semibold mp-red">Rule break · Win</p>
                <p className="text-[11px] mp-faint mt-0.5">Profitable luck reinforces bad habits</p>
              </div>
              <span className="text-2xl font-mono font-semibold tabular-nums">{matrix.badWin}</span>
            </div>
            <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm flex items-baseline justify-between border-l-2" style={{ borderLeftColor: 'var(--mp-green)' }}>
              <div>
                <p className="text-xs font-semibold mp-green">Good process · Valid loss</p>
                <p className="text-[11px] mp-faint mt-0.5">Disciplined cost of doing business</p>
              </div>
              <span className="text-2xl font-mono font-semibold tabular-nums">{matrix.goodLoss}</span>
            </div>
            <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm flex items-baseline justify-between border-l-2" style={{ borderLeftColor: 'var(--mp-red)' }}>
              <div>
                <p className="text-xs font-semibold mp-red">Rule break · Loss</p>
                <p className="text-[11px] mp-faint mt-0.5">Review triggers and skipped checks</p>
              </div>
              <span className="text-2xl font-mono font-semibold tabular-nums">{matrix.badLoss}</span>
            </div>
          </div>
          <p className="text-[11px] mp-faint font-mono">
            Avg checklist completion: {checklistAvg !== null ? `${checklistAvg}%` : 'No checklist snapshots yet'} · Psychology check-ins logged: {checkIns.length}
          </p>
        </section>

        {/* Process charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
            <h3 className="text-sm font-semibold">Rule adherence distribution</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ruleData}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: theme === 'dark' ? 'rgba(178,181,190,0.06)' : 'rgba(19,23,34,0.04)' }}
                    contentStyle={{ backgroundColor: tooltipBg, borderColor: gridColor, borderRadius: '10px', fontSize: 12, color: tooltipText }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {ruleData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.name === 'Followed'
                            ? green
                            : entry.name === 'Rule Break'
                              ? red
                              : neutralBar
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
            <h3 className="text-sm font-semibold">Execution quality grades</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={execData}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: theme === 'dark' ? 'rgba(178,181,190,0.06)' : 'rgba(19,23,34,0.04)' }}
                    contentStyle={{ backgroundColor: tooltipBg, borderColor: gridColor, borderRadius: '10px', fontSize: 12, color: tooltipText }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} fill={neutralBar} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Separate Financial P&L section */}
        <section className="pt-6 border-t mp-border-subtle space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Realised net P&amp;L by instrument ({accountFilter})</h2>
            <p className="text-[11px] mp-faint">Reported separately from your psychology and discipline scores.</p>
          </div>

          {instrumentPnL.length === 0 ? (
            <p className="text-xs mp-faint">No closed trades with P&amp;L data under this filter yet.</p>
          ) : (
            <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={instrumentPnL}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="instrument" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => formatMoney(Number(val), currency)}
                    cursor={{ fill: theme === 'dark' ? 'rgba(178,181,190,0.06)' : 'rgba(19,23,34,0.04)' }}
                    contentStyle={{ backgroundColor: tooltipBg, borderColor: gridColor, borderRadius: '10px', fontSize: 12, color: tooltipText }}
                  />
                  <Bar dataKey="net" radius={[4, 4, 0, 0]}>
                    {instrumentPnL.map((row) => (
                      <Cell key={row.instrument} fill={row.net >= 0 ? green : red} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
