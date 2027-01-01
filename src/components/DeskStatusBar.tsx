import { useEffect, useMemo, useState } from 'react';
import { Clock, Cloud, CloudOff } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { formatMoney, netRealised } from '../lib/format';

function formatEatClock(now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
  } catch {
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
}

function formatDeskDate(now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(now);
  } catch {
    return now.toDateString();
  }
}

export function getActiveMarketSession(now: Date): { label: string; active: boolean } {
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return { label: 'Weekend Review', active: false };
  const h = now.getUTCHours();
  const london = h >= 7 && h < 16;
  const ny = h >= 12 && h < 21;
  const asia = h >= 0 && h < 9;
  if (london && ny) return { label: 'London · NY Overlap', active: true };
  if (london) return { label: 'London Session', active: true };
  if (ny) return { label: 'New York Session', active: true };
  if (asia) return { label: 'Asian Session', active: true };
  return { label: 'Off-Peak Hours', active: false };
}

export function DeskStatusBar() {
  const { entries, preferences, syncState, pendingSyncCount, lastError, refreshData, flushPendingSync } = useApp();
  const currency = preferences?.currency || 'USD';
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const eatTime = useMemo(() => formatEatClock(now), [now]);
  const deskDate = useMemo(() => formatDeskDate(now), [now]);
  const session = useMemo(() => getActiveMarketSession(now), [now]);

  const stats = useMemo(() => {
    let liveClosed = 0;
    let demoClosed = 0;
    let liveNet = 0;
    let demoNet = 0;

    for (const e of entries) {
      if (e.entryType !== 'trade') continue;
      const isClosed = Boolean(e.outcome && !['Open', 'No Trade', 'N/A'].includes(e.outcome));
      if (!isClosed) continue;
      const val = netRealised(e);
      if (e.accountType === 'Live') {
        liveClosed += 1;
        liveNet += val;
      } else if (e.accountType === 'Demo') {
        demoClosed += 1;
        demoNet += val;
      }
    }

    return { liveClosed, demoClosed, liveNet, demoNet };
  }, [entries]);

  return (
    <div className="h-10 px-4 md:px-6 mp-glass-bar border-b mp-border-subtle flex items-center justify-between gap-4 shrink-0 text-xs overflow-x-auto">
      <div className="flex items-center gap-3.5 md:gap-4 shrink-0">
        {/* Warm human date & time */}
        <div className="flex items-center gap-1.5 mp-muted tabular-nums whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 mp-faint" />
          <span>{deskDate}</span>
          <span aria-hidden="true" className="opacity-40">·</span>
          <span className="mp-text font-medium">{eatTime}</span>
        </div>

        <span aria-hidden="true" className="hidden md:inline-block h-3.5 w-px" style={{ backgroundColor: 'var(--mp-border)' }} />

        {/* Live UTC-derived market session */}
        <div className="hidden md:flex items-center gap-1.5 whitespace-nowrap">
          <span className={session.active ? 'mp-text font-medium' : 'mp-muted'}>
            {session.label}
          </span>
        </div>

        <span aria-hidden="true" className="h-3.5 w-px" style={{ backgroundColor: 'var(--mp-border)' }} />

        {/* Quiet gentle save status */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          {pendingSyncCount > 0 ? (
            <button
              type="button"
              onClick={() => void flushPendingSync()}
              title={lastError || 'Saved on this device — will sync to the cloud automatically'}
              className="inline-flex items-center gap-1.5 text-amber-500 font-medium hover:underline cursor-pointer"
            >
              <CloudOff className="w-3.5 h-3.5" />
              <span>
                Saved locally · {pendingSyncCount} pending
              </span>
            </button>
          ) : syncState === 'error' ? (
            <button
              type="button"
              onClick={() => void refreshData()}
              title={lastError || 'Cloud save failed — click to retry sync'}
              className="inline-flex items-center gap-1.5 mp-red font-medium hover:underline cursor-pointer"
            >
              <CloudOff className="w-3.5 h-3.5" />
              <span>Couldn&apos;t save · Retry</span>
            </button>
          ) : (
            <>
              <Cloud className="w-3.5 h-3.5 mp-green" />
              <span className={syncState === 'saving' ? 'mp-text' : 'mp-muted'}>
                {syncState === 'saving' ? 'Saving page…' : 'Safely saved'}
              </span>
            </>
          )}
        </div>

        <span aria-hidden="true" className="hidden sm:inline-block h-3.5 w-px" style={{ backgroundColor: 'var(--mp-border)' }} />

        {/* Quiet Live / Demo balance summary */}
        <div className="hidden sm:flex items-center gap-4 whitespace-nowrap tabular-nums">
          <div className="flex items-center gap-1.5">
            <span className="mp-faint">Live</span>
            <span className="mp-faint text-[11px] font-mono">({stats.liveClosed})</span>
            <span
              className={`font-mono font-medium ${
                stats.liveNet > 0 ? 'mp-green' : stats.liveNet < 0 ? 'mp-red' : 'mp-muted'
              }`}
            >
              {stats.liveClosed > 0 ? formatMoney(stats.liveNet, currency) : '—'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="mp-faint">Demo</span>
            <span className="mp-faint text-[11px] font-mono">({stats.demoClosed})</span>
            <span
              className={`font-mono font-medium ${
                stats.demoNet > 0 ? 'mp-green' : stats.demoNet < 0 ? 'mp-red' : 'mp-muted'
              }`}
            >
              {stats.demoClosed > 0 ? formatMoney(stats.demoNet, currency) : '—'}
            </span>
          </div>
        </div>
      </div>

      <p className="hidden xl:block font-hand text-[16px] mp-green whitespace-nowrap shrink-0">
        Make yourself at home in your journal.
      </p>
    </div>
  );
}
