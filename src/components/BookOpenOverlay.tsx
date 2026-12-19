import { useEffect } from 'react';
import { formatMoney } from '../lib/format';

export interface OpeningBookData {
  id: string;
  title: string;
  day: string;
  monthYear: string;
  weekday: string;
  accountType: 'Live' | 'Demo';
  instrument?: string;
  direction?: string;
  statusLabel: string;
  statusTone: 'win' | 'loss' | 'neutral';
  netAmount: number | null;
  currency: string;
  traderName: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
}

interface BookOpenOverlayProps {
  book: OpeningBookData;
  onRevealUnderlying: () => void;
  onComplete: () => void;
}

export function BookOpenOverlay({ book, onRevealUnderlying, onComplete }: BookOpenOverlayProps) {
  useEffect(() => {
    const revealTimer = window.setTimeout(onRevealUnderlying, 380);
    const doneTimer = window.setTimeout(onComplete, 920);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onRevealUnderlying, onComplete]);

  return (
    <div
      aria-hidden="true"
      className="mp-book-overlay fixed inset-0 z-[90] flex items-center justify-center p-6 pointer-events-none bg-black/55 backdrop-blur-[2px]"
    >
      <div className="mp-book-perspective flex items-center justify-center">
        <div className="mp-book-assembly w-[min(78vw,340px)] aspect-[3/4]">
          {/* Inside Page Revealed Beneath the Swinging Cover */}
          <div className="mp-book-inner-page absolute inset-0 rounded-2xl mp-surface border mp-border overflow-hidden flex flex-col justify-between p-7 mp-shadow">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] font-mono mp-faint">
                <span>{book.accountType.toUpperCase()}</span>
                <span>{book.instrument || 'Journal'}</span>
              </div>
              <div className="pt-2 border-t mp-border-subtle space-y-1">
                <p className="text-xs font-mono mp-green">Chapter 01</p>
                <p className="text-lg font-semibold mp-text leading-snug line-clamp-2">
                  {book.title}
                </p>
              </div>
              <div className="space-y-2.5 pt-3">
                <div className="h-2.5 rounded-full mp-surface-2 w-4/5" />
                <div className="h-2.5 rounded-full mp-surface-2 w-full" />
                <div className="h-2.5 rounded-full mp-surface-2 w-3/4" />
                <div className="h-2.5 rounded-full mp-surface-2 w-5/6" />
              </div>
            </div>
            <div className="pt-4 border-t mp-border-subtle flex items-center justify-between text-xs font-mono mp-muted">
              <span>{book.traderName}</span>
              <span>Opening…</span>
            </div>
          </div>

          {/* Swinging Colored Hardcover Front */}
          <div
            style={{
              background: `linear-gradient(155deg, ${book.bgFrom} 0%, ${book.bgTo} 100%)`,
              color: '#f5f6f7',
            }}
            className="mp-book-front absolute inset-0 rounded-2xl border border-white/15 overflow-hidden flex flex-col justify-between shadow-2xl"
          >
            {/* Spine crease */}
            <div className="absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-black/45 via-black/15 to-transparent" />
            <div className="absolute inset-y-0 left-4 w-px bg-white/15" />
            <div className="absolute inset-2.5 left-6 rounded-xl border border-white/[0.12]" />

            <div className="relative pl-9 pr-6 pt-6 flex items-start justify-between gap-2 text-xs font-mono">
              <span
                className="font-semibold truncate"
                style={{ color: book.accountType === 'Live' ? '#6ee7b7' : 'rgba(245,246,247,0.85)' }}
              >
                {book.accountType.toUpperCase()}
                {book.instrument ? ` · ${book.instrument}` : ''}
              </span>
              <span
                style={{
                  color:
                    book.statusTone === 'win'
                      ? '#6ee7b7'
                      : book.statusTone === 'loss'
                        ? '#fda4af'
                        : 'rgba(245,246,247,0.72)',
                }}
              >
                {book.statusLabel}
              </span>
            </div>

            <div className="relative pl-9 pr-6 py-4 space-y-2">
              {book.weekday && (
                <p className="text-xs font-mono" style={{ color: book.accent }}>
                  {book.weekday}
                </p>
              )}
              <p className="text-6xl font-semibold tracking-tight leading-none tabular-nums text-white">
                {book.day}
              </p>
              <p className="text-base font-medium text-white/75">{book.monthYear}</p>
              {book.netAmount !== null && (
                <p
                  className="text-lg font-mono font-semibold tabular-nums pt-2"
                  style={{ color: book.netAmount > 0 ? '#6ee7b7' : book.netAmount < 0 ? '#fda4af' : '#f5f6f7' }}
                >
                  {formatMoney(book.netAmount, book.currency)}
                </p>
              )}
            </div>

            <div className="relative pl-9 pr-6 pb-6 pt-4 border-t border-white/12 space-y-1.5">
              <p className="text-sm font-semibold text-white line-clamp-2 leading-snug">{book.title}</p>
              <p className="text-[11px] font-mono text-white/60 truncate">{book.traderName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
