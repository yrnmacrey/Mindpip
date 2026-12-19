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

export function DeskStatusBar() {
  const { entries, preferences, syncState } = useApp();
  const currency = preferences?.currency || 'USD';
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const eatTime = useMemo(() => formatEatClock(now), [now]);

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
      } else {
        demoClosed += 1;
        demoNet += val;
      }
    }

    return { liveClosed, demoClosed, liveNet, demoNet };
  }, [entries]);

  return (
    <div className="h-9 px-4 md:px-6 mp-surface border-b mp-border-subtle flex items-center justify-between gap-4 shrink-0 text-[11px] font-mono overflow-x-auto">
      <div className="flex items-center gap-4 md:gap-5 shrink-0">
        {/* EAT Clock */}
        <div className="flex items-center gap-1.5 mp-muted tabular-nums">
          <Clock className="w-3 h-3 mp-faint" />
          <span className="mp-text font-medium">{eatTime}</span>
          <span className="mp-faint">EAT</span>
        </div>

        <span className="h-3.5 w-px" style={{ backgroundColor: 'var(--mp-border)' }} />

        {/* Real Cloud Backup / Sync State */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          {syncState === 'error' ? (
            <>
              <CloudOff className="w-3.5 h-3.5 mp-red" />
              <span className="mp-red font-medium">Sync error</span>
            </>
          ) : (
            <>
              <Cloud className="w-3.5 h-3.5 mp-green" />
              <span className={syncState === 'saving' ? 'mp-text' : 'mp-muted'}>
                {syncState === 'saving' ? 'Syncing to cloud…' : 'Cloud synced'}
              </span>
            </>
          )}
        </div>

        <span className="hidden sm:inline-block h-3.5 w-px" style={{ backgroundColor: 'var(--mp-border)' }} />

        {/* Real Closed Live / Demo Stats from Firestore */}
        <div className="hidden sm:flex items-center gap-4 whitespace-nowrap tabular-nums">
          <div className="flex items-center gap-1.5">
            <span className="mp-faint uppercase tracking-wider text-[10px]">Live</span>
            <span className="mp-muted">({stats.liveClosed})</span>
            <span
              className={`font-medium ${
                stats.liveNet > 0 ? 'mp-green' : stats.liveNet < 0 ? 'mp-red' : 'mp-text'
              }`}
            >
              {stats.liveClosed > 0 ? formatMoney(stats.liveNet, currency) : '—'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="mp-faint uppercase tracking-wider text-[10px]">Demo</span>
            <span className="mp-muted">({stats.demoClosed})</span>
            <span
              className={`font-medium ${
                stats.demoNet > 0 ? 'mp-green' : stats.demoNet < 0 ? 'mp-red' : 'mp-text'
              }`}
            >
              {stats.demoClosed > 0 ? formatMoney(stats.demoNet, currency) : '—'}
            </span>
          </div>
        </div>
      </div>

      <p className="hidden lg:block mp-green tracking-wide whitespace-nowrap shrink-0 font-medium opacity-90">
        Lock in season begins.
      </p>
    </div>
  );
}
