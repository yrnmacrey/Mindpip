import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { AccountFilter, CalendarDayStatus } from '../types/mindpip';
import { formatMoney, netRealised, todayISO, formatShortDate } from '../lib/format';

interface CalendarViewProps {
  onOpenEntry: (id: string) => void;
}

const DAY_STATUS_LABELS: Record<CalendarDayStatus, string> = {
  traded: 'Traded',
  deliberate_no_trade: 'Deliberate no-trade',
  no_valid_setup: 'No valid setup',
  did_not_trade: 'Did not trade',
};

export function CalendarView({ onOpenEntry }: CalendarViewProps) {
  const { entries, calendarDays, checkIns, accountFilter, setAccountFilter, saveCalendarDay, preferences } = useApp();
  const currency = preferences?.currency || 'USD';

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [instrumentFilter, setInstrumentFilter] = useState('All');
  const [strategyFilter, setStrategyFilter] = useState('All');
  const [dayStatusInput, setDayStatusInput] = useState<CalendarDayStatus>('deliberate_no_trade');
  const [dayNoteInput, setDayNoteInput] = useState('');

  const instruments = useMemo(
    () => Array.from(new Set(entries.map((e) => e.instrument).filter(Boolean) as string[])).sort(),
    [entries]
  );
  const strategies = useMemo(
    () => Array.from(new Set(entries.map((e) => e.strategyName).filter(Boolean) as string[])).sort(),
    [entries]
  );

  const filteredTrades = useMemo(() => {
    return entries.filter((e) => {
      if (e.entryType !== 'trade') return false;
      if (accountFilter !== 'Combined' && e.accountType !== accountFilter) return false;
      if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) return false;
      if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) return false;
      return true;
    });
  }, [entries, accountFilter, instrumentFilter, strategyFilter]);

  const tradesByDate = useMemo(() => {
    const map: Record<string, typeof filteredTrades> = {};
    filteredTrades.forEach((t) => {
      map[t.date] = map[t.date] || [];
      map[t.date].push(t);
    });
    return map;
  }, [filteredTrades]);

  const dayMetaByDate = useMemo(() => {
    const map: Record<string, (typeof calendarDays)[number]> = {};
    calendarDays.forEach((d) => {
      map[d.date] = d;
    });
    return map;
  }, [calendarDays]);

  // Build calendar grid (Mon–Sun)
  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push(iso);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthStats = useMemo(() => {
    const monthTrades = filteredTrades.filter((t) => t.date.startsWith(monthPrefix));
    const closed = monthTrades.filter((t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome));
    const open = monthTrades.filter((t) => t.outcome === 'Open');
    return {
      realised: closed.reduce((s, t) => s + netRealised(t), 0),
      unrealised: open.reduce((s, t) => s + (t.unrealisedPnL || 0), 0),
      closedCount: closed.length,
      openCount: open.length,
    };
  }, [filteredTrades, monthPrefix]);

  const selectedDayTrades = tradesByDate[selectedDate] || [];
  const selectedDayEntries = entries.filter((e) => e.date === selectedDate);
  const selectedDayCheckIns = checkIns.filter((c) => c.date === selectedDate);
  const selectedDayMeta = dayMetaByDate[selectedDate];

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    const existing = dayMetaByDate[iso];
    setDayStatusInput(existing?.status || 'deliberate_no_trade');
    setDayNoteInput(existing?.note || '');
  };

  const monthLabel = firstDayOfMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="h-full overflow-y-auto mp-chart-bg px-6 md:px-10 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header & filters */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Trading Calendar</h1>
            <p className="text-xs mp-muted">
              Realised net P&amp;L includes fees and swaps; open unrealised P&amp;L is reported separately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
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
                  {f}
                </button>
              ))}
            </div>
            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-xl border border-transparent mp-surface-2 mp-text"
            >
              <option value="All">All instruments</option>
              {instruments.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
            <select
              value={strategyFilter}
              onChange={(e) => setStrategyFilter(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-xl border border-transparent mp-surface-2 mp-text"
            >
              <option value="All">All strategies</option>
              {strategies.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Month switcher & totals */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (month === 0) { setMonth(11); setYear((y) => y - 1); }
                else setMonth((m) => m - 1);
              }}
              className="p-2 rounded-full border mp-border mp-surface mp-shadow-sm cursor-pointer hover:opacity-85 transition-opacity"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-semibold min-w-[150px] text-center">{monthLabel}</h2>
            <button
              type="button"
              onClick={() => {
                if (month === 11) { setMonth(0); setYear((y) => y + 1); }
                else setMonth((m) => m + 1);
              }}
              className="p-2 rounded-full border mp-border mp-surface mp-shadow-sm cursor-pointer hover:opacity-85 transition-opacity"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-mono">
            <div>
              <span className="mp-faint mr-2">Realised ({accountFilter})</span>
              <span className={monthStats.realised > 0 ? 'mp-green font-semibold' : monthStats.realised < 0 ? 'mp-red font-semibold' : ''}>
                {formatMoney(monthStats.realised, currency)}
              </span>
            </div>
            <div>
              <span className="mp-faint mr-2">Open unrealised</span>
              <span>{monthStats.openCount > 0 ? formatMoney(monthStats.unrealised, currency) : '—'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Calendar grid */}
          <div className="lg:col-span-8">
            <div className="rounded-2xl overflow-hidden border mp-border mp-surface mp-shadow-sm">
              <div className="grid grid-cols-7 text-center text-[11px] font-mono mp-faint border-b mp-border-subtle mp-surface-2">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, idx) => (
                  <div key={d} className={`py-2.5 ${idx < 6 ? 'border-r mp-border-subtle' : ''}`}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {cells.map((iso, i) => {
                  const isLastCol = i % 7 === 6;
                  const isLastRow = i >= cells.length - 7;
                  const cellBorders = `${!isLastCol ? 'border-r' : ''} ${!isLastRow ? 'border-b' : ''} mp-border-subtle`;
                  if (!iso) {
                    return <div key={`empty_${i}`} className={`h-24 ${cellBorders} mp-bg opacity-35`} />;
                  }
                  const dayNum = Number(iso.slice(8));
                  const list = tradesByDate[iso] || [];
                  const closed = list.filter((t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome));
                  const dayNet = closed.reduce((s, t) => s + netRealised(t), 0);
                  const meta = dayMetaByDate[iso];
                  const isSelected = iso === selectedDate;
                  const toneClass =
                    closed.length > 0
                      ? dayNet > 0
                        ? 'mp-green-bg'
                        : dayNet < 0
                          ? 'mp-red-bg'
                          : 'mp-surface'
                      : 'mp-surface hover:mp-surface-2/50';

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => handleSelectDate(iso)}
                      className={`h-24 p-2.5 ${cellBorders} text-left flex flex-col justify-between transition-colors cursor-pointer ${toneClass} ${
                        isSelected ? 'ring-2 ring-inset ring-[var(--mp-text)]/70' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span>{dayNum}</span>
                        {list.length > 0 && <span className="mp-faint">{list.length}t</span>}
                      </div>
                      {closed.length > 0 ? (
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-mono font-semibold truncate">
                            {formatMoney(dayNet, currency)}
                          </p>
                          <p className="text-[10px] opacity-80 truncate">
                            {dayNet > 0 ? 'Profit' : dayNet < 0 ? 'Loss' : 'Flat'}
                          </p>
                        </div>
                      ) : meta ? (
                        <p className="text-[10px] mp-muted leading-tight line-clamp-2">
                          {DAY_STATUS_LABELS[meta.status]}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Daily breakdown panel */}
          <div className="lg:col-span-4 space-y-5">
            <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
              <div className="space-y-1 border-b mp-border-subtle pb-3">
                <h3 className="text-sm font-semibold">{formatShortDate(selectedDate)}</h3>
                <p className="text-[11px] font-mono mp-faint">
                  {selectedDayTrades.length} trade(s) ({accountFilter}) · {selectedDayCheckIns.length} check-in(s)
                </p>
              </div>

              {selectedDayTrades.length > 0 ? (
                <div className="space-y-2">
                  {selectedDayTrades.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpenEntry(t.id)}
                      className="w-full p-3 rounded-xl mp-surface-2 text-left hover:opacity-90 cursor-pointer transition-opacity"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium truncate">{t.title}</span>
                        <span className={`font-mono ${t.outcome === 'Win' ? 'mp-green' : t.outcome === 'Loss' ? 'mp-red' : 'mp-muted'}`}>
                          {t.outcome === 'Open' ? 'Open' : formatMoney(netRealised(t), currency)}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono mp-faint mt-0.5">
                        {t.accountType.toUpperCase()} · {t.instrument || '—'} · {t.ruleAdherence || 'Unrated'}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs mp-faint">No trades logged for this date under the current filter.</p>
              )}

              {/* Non-trade day status classification */}
              <div className="pt-3 border-t mp-border-subtle space-y-2.5">
                <label className="block space-y-1.5 text-xs">
                  <span className="mp-muted font-medium">Day classification</span>
                  <select
                    value={selectedDayMeta?.status || dayStatusInput}
                    onChange={(e) => setDayStatusInput(e.target.value as CalendarDayStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text text-xs"
                  >
                    <option value="deliberate_no_trade">Deliberate no-trade (disciplined pass)</option>
                    <option value="no_valid_setup">No valid setup</option>
                    <option value="did_not_trade">Did not trade (away / other)</option>
                    <option value="traded">Traded</option>
                  </select>
                </label>
                <textarea
                  rows={2}
                  value={dayNoteInput}
                  onChange={(e) => setDayNoteInput(e.target.value)}
                  placeholder="Optional daily note…"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text text-xs"
                />
                <button
                  type="button"
                  onClick={() => saveCalendarDay({ date: selectedDate, status: dayStatusInput, note: dayNoteInput })}
                  className="w-full py-2 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer transition-opacity"
                >
                  Save daily status
                </button>
              </div>

              {selectedDayEntries.filter((e) => e.entryType !== 'trade').length > 0 && (
                <div className="pt-3 border-t mp-border-subtle space-y-1.5">
                  <p className="text-[11px] font-semibold mp-muted">Linked journal notes</p>
                  {selectedDayEntries
                    .filter((e) => e.entryType !== 'trade')
                    .map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onOpenEntry(n.id)}
                        className="block w-full text-left text-xs mp-text hover:underline truncate cursor-pointer"
                      >
                        {n.title}
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
