import { useEffect } from 'react';
import { formatMoney } from '../lib/format';
import type { MotivatingCover } from '../lib/covers';
import { BookCoverFace } from './BookCoverFace';
import type { EntryAccountType } from '../types/mindpip';

export interface OpeningBookData {
  id: string;
  title: string;
  day: string;
  monthYear: string;
  weekday: string;
  accountType: EntryAccountType;
  instrument?: string;
  direction?: string;
  statusLabel: string;
  statusTone: 'win' | 'loss' | 'neutral';
  netAmount: number | null;
  currency: string;
  traderName: string;
  cover: MotivatingCover;
  coverThemeMode: 'dark' | 'light';
  quoteText: string;
  quoteAuthor: string;
}

interface BookOpenOverlayProps {
  book: OpeningBookData;
  onRevealUnderlying: () => void;
  onComplete: () => void;
}

export function BookOpenOverlay({ book, onRevealUnderlying, onComplete }: BookOpenOverlayProps) {
  useEffect(() => {
    const revealTimer = window.setTimeout(onRevealUnderlying, 420);
    const doneTimer = window.setTimeout(onComplete, 980);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onRevealUnderlying, onComplete]);

  const isLight = book.coverThemeMode === 'light';
  const pal = isLight ? book.cover.light : book.cover.dark;

  return (
    <div
      aria-hidden="true"
      className={`mp-book-overlay fixed inset-0 z-[90] flex items-center justify-center p-6 pointer-events-none backdrop-blur-[2px] ${
        isLight ? 'bg-slate-900/35' : 'bg-black/68'
      }`}
    >
      <div className="mp-book-perspective flex items-center justify-center">
        <div className="mp-book-assembly w-[min(82vw,360px)] aspect-[3/4]">
          {/* Inside Page Revealed Beneath the Swinging Cover — Handwritten Quote Lives INSIDE */}
          <div className="mp-book-inner-page absolute inset-0 rounded-2xl mp-surface border mp-border overflow-hidden flex flex-col justify-between p-7 mp-shadow">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] mp-faint">
                <span>{book.accountType} journal</span>
                <span>{book.instrument || 'Journal'}</span>
              </div>
              <div className="pt-3 border-t mp-border-subtle space-y-2">
                <p className="font-signature text-2xl mp-green leading-snug">
                  &ldquo;{book.quoteText}&rdquo;
                </p>
                <p className="font-hand text-base mp-muted">— {book.quoteAuthor}</p>
              </div>
              <div className="space-y-3 pt-4">
                <div className="h-px mp-surface-2 w-full" />
                <div className="h-px mp-surface-2 w-full" />
                <div className="h-px mp-surface-2 w-5/6" />
                <div className="h-px mp-surface-2 w-full" />
              </div>
            </div>
            <div className="pt-4 border-t mp-border-subtle flex items-center justify-between text-xs mp-muted">
              <span className="font-book italic">{book.traderName}</span>
              <span>Opening…</span>
            </div>
          </div>

          {/* Swinging Adaptive Cinematic Motivational Hardcover Front */}
          <div
            className="mp-book-front absolute inset-0 rounded-2xl overflow-hidden shadow-2xl"
            style={{ border: `1px solid ${pal.border}` }}
          >
            <BookCoverFace
              cover={book.cover}
              themeMode={book.coverThemeMode}
              compact={false}
              dateDay={book.day}
              dateMonthYear={book.monthYear}
              metaLabel={book.instrument || book.accountType}
              topRight={
                <span
                  className="text-[11px] font-mono font-medium drop-shadow"
                  style={{
                    color:
                      book.statusTone === 'win'
                        ? pal.statusWin
                        : book.statusTone === 'loss'
                          ? pal.statusLoss
                          : undefined,
                  }}
                >
                  {book.statusLabel}
                </span>
              }
              bottomFooter={
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{book.title}</span>
                  {book.netAmount !== null && (
                    <span
                      className="font-semibold shrink-0"
                      style={{
                        color:
                          book.netAmount > 0
                            ? pal.statusWin
                            : book.netAmount < 0
                              ? pal.statusLoss
                              : undefined,
                      }}
                    >
                      {formatMoney(book.netAmount, book.currency)}
                    </span>
                  )}
                </div>
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
