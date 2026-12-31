import type { ReactNode } from 'react';
import type { MotivatingCover } from '../lib/covers';

interface BookCoverFaceProps {
  cover: MotivatingCover;
  themeMode: 'dark' | 'light';
  /** Prominent enlarged day number (e.g. "19") */
  dateDay: string;
  /** Month & year label (e.g. "Dec 2026") */
  dateMonthYear: string;
  /** Short secondary metadata beside the date (e.g. "XAU/USD" or "Live") */
  metaLabel?: string;
  topRight?: ReactNode;
  bottomFooter?: ReactNode;
  compact?: boolean;
}

/**
 * Renders a real editorial motivational book cover with enlarged date stamps,
 * 5 distinct composition layouts, unique film-grade photography variations,
 * and true Dark Mode (cinematic full-bleed) / Light Mode (crisp gallery matte)
 * editions.
 */
export function BookCoverFace({
  cover,
  themeMode,
  dateDay,
  dateMonthYear,
  metaLabel,
  topRight,
  bottomFooter,
  compact = false,
}: BookCoverFaceProps) {
  const isLight = themeMode === 'light';
  const pal = isLight ? cover.light : cover.dark;
  const isSplit = cover.layout === 'split-band';

  const transforms: string[] = [];
  if (cover.imageFlipX) transforms.push('scaleX(-1)');
  if (cover.imageScale) transforms.push(`scale(${cover.imageScale})`);

  const imgStyle = {
    objectPosition: cover.objectPosition,
    transform: transforms.length > 0 ? transforms.join(' ') : undefined,
    filter: cover.photoFilter,
  };

  const renderDateStamp = (onDarkPhoto: boolean) => {
    const numColor = onDarkPhoto ? '#ffffff' : pal.ink;
    const subColor = onDarkPhoto ? 'rgba(255,255,255,0.82)' : pal.inkMuted;
    const accentColor = onDarkPhoto ? cover.dark.accent : pal.accent;
    return (
      <div
        className="flex items-end gap-2 min-w-0"
        style={onDarkPhoto ? { textShadow: '0 2px 14px rgba(0,0,0,0.5)' } : undefined}
      >
        <span
          className={`font-cover-display font-bold tabular-nums leading-[0.84] tracking-tight shrink-0 ${
            compact ? 'text-[34px] xl:text-[38px]' : 'text-[44px] sm:text-[48px]'
          }`}
          style={{ color: numColor }}
        >
          {dateDay}
        </span>
        <div className="min-w-0 pb-0.5 leading-tight">
          <p
            className={`font-mono uppercase font-semibold tracking-[0.1em] truncate ${
              compact ? 'text-[10.5px]' : 'text-[12px]'
            }`}
            style={{ color: accentColor }}
          >
            {dateMonthYear}
          </p>
          {metaLabel && (
            <p
              className={`font-mono truncate ${compact ? 'text-[10px]' : 'text-[11px]'}`}
              style={{ color: subColor }}
            >
              {metaLabel}
            </p>
          )}
        </div>
      </div>
    );
  };

  const renderHeadline = (sizeClass: string, alignClass: string, onDarkPhoto: boolean) => {
    const inkColor = onDarkPhoto ? '#f9f8f5' : pal.ink;
    const accentColor = onDarkPhoto ? cover.dark.accent : pal.accent;
    return (
      <div className={`space-y-1 ${alignClass}`}>
        <div
          className={`font-cover-display font-bold uppercase tracking-[0.015em] leading-[0.98] ${sizeClass}`}
          style={{
            color: inkColor,
            textShadow: onDarkPhoto ? '0 2px 14px rgba(0,0,0,0.48)' : 'none',
          }}
        >
          {cover.headlineLines.map((line, i) => (
            <span
              key={i}
              className="block"
              style={i === cover.accentLineIndex ? { color: accentColor } : undefined}
            >
              {line}
            </span>
          ))}
        </div>
        <p
          className={`${compact ? 'text-[10px]' : 'text-[11px]'} leading-snug font-medium line-clamp-2 pt-0.5`}
          style={{
            color: onDarkPhoto ? 'rgba(249,248,245,0.82)' : pal.inkMuted,
            textShadow: onDarkPhoto ? '0 1px 8px rgba(0,0,0,0.48)' : 'none',
          }}
        >
          {cover.meaning}
        </p>
      </div>
    );
  };

  // LIGHT MODE: Crisp light cotton/editorial jacket framing the cinematic photo cleanly
  if (isLight) {
    return (
      <div
        className="relative w-full h-full flex flex-col justify-between overflow-hidden mp-book-paper"
        style={{ backgroundColor: pal.jacketBg, color: pal.ink }}
      >
        {/* Subtle left spine crease */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-4 z-10"
          style={{
            background:
              'linear-gradient(90deg, rgba(19,23,34,0.14) 0%, rgba(19,23,34,0.03) 68%, transparent 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3.5 w-px z-10"
          style={{ backgroundColor: 'rgba(19,23,34,0.11)' }}
        />

        {/* Satin ribbon */}
        <div
          aria-hidden="true"
          className="mp-book-ribbon pointer-events-none absolute top-0 right-4 w-2.5 h-6 z-20 opacity-95 shadow-sm"
          style={{ backgroundColor: pal.accent }}
        />

        {/* Enlarged Top Date Stamp */}
        <div className="relative z-10 pl-7 pr-9 pt-3.5 pb-1 flex items-start justify-between gap-2">
          {renderDateStamp(false)}
          {topRight && <div className="shrink-0 pt-0.5">{topRight}</div>}
        </div>

        {/* Dynamic Light Jacket Layout */}
        {isSplit || cover.layout === 'top-editorial' ? (
          <div className="relative z-10 flex-1 flex flex-col justify-between pl-7 pr-4 py-1.5 min-h-0 gap-2">
            {renderHeadline(
              compact ? 'text-[19px] xl:text-[21px]' : 'text-[23px] xl:text-[25px]',
              'text-left',
              false
            )}
            <div
              className="relative flex-1 min-h-0 rounded-lg overflow-hidden border"
              style={{ borderColor: pal.border }}
            >
              <img
                src={cover.imageUrl}
                alt={`${cover.title} — ${cover.meaning}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                style={imgStyle}
              />
            </div>
          </div>
        ) : cover.layout === 'center-impact' ? (
          <div className="relative z-10 flex-1 flex flex-col justify-between pl-7 pr-4 py-1.5 min-h-0">
            <div
              className="relative flex-1 min-h-0 rounded-lg overflow-hidden border flex items-center justify-center"
              style={{ borderColor: pal.border }}
            >
              <img
                src={cover.imageUrl}
                alt={`${cover.title} — ${cover.meaning}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                style={imgStyle}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(10,12,16,0.22) 0%, rgba(10,12,16,0.6) 50%, rgba(10,12,16,0.28) 100%)',
                }}
              />
              <div className="relative px-3 text-center">
                {renderHeadline(compact ? 'text-[19px] xl:text-[21px]' : 'text-[22px] xl:text-[24px]', 'text-center', true)}
              </div>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex-1 flex flex-col justify-between pl-7 pr-4 py-1.5 min-h-0 gap-2">
            <div
              className="relative flex-1 min-h-0 rounded-lg overflow-hidden border"
              style={{ borderColor: pal.border }}
            >
              <img
                src={cover.imageUrl}
                alt={`${cover.title} — ${cover.meaning}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                style={imgStyle}
              />
            </div>
            {renderHeadline(
              compact ? 'text-[19px] xl:text-[21px]' : 'text-[22px] xl:text-[24px]',
              cover.layout === 'asymmetric-left' ? 'text-left' : 'text-center',
              false
            )}
          </div>
        )}

        {/* Quiet Bottom Bar */}
        {bottomFooter ? (
          <div
            className="relative z-10 pl-7 pr-4 pb-3 pt-2 text-[10.5px] font-mono tabular-nums"
            style={{ borderTop: `1px solid ${pal.border}`, color: pal.inkMuted }}
          >
            {bottomFooter}
          </div>
        ) : (
          <div className="pb-2 text-center text-[9.5px] font-mono tracking-[0.22em] opacity-55 pl-3">
            TRADEMIND
          </div>
        )}
      </div>
    );
  }

  // DARK MODE: Full-bleed cinematic dramatic motivational book cover
  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden"
      style={{ backgroundColor: pal.jacketBg, color: pal.ink }}
    >
      {/* Full-bleed cinematic photo (or split band framed photo) */}
      {isSplit ? (
        <div className="relative flex-1 min-h-0 w-full overflow-hidden">
          <img
            src={cover.imageUrl}
            alt={`${cover.title} — ${cover.meaning}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            style={imgStyle}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, ${pal.scrimTop} 0%, transparent 45%, ${pal.jacketBg} 100%)`,
            }}
          />
        </div>
      ) : (
        <>
          <img
            src={cover.imageUrl}
            alt={`${cover.title} — ${cover.meaning}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            style={imgStyle}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(180deg, ${pal.scrimTop} 0%, ${pal.scrimMid} 46%, ${pal.scrimBottom} 100%)`,
            }}
          />
        </>
      )}

      {/* Subtle cloth spine seam & ribbon bookmark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-5 z-10"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.18) 65%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-4 w-px z-10"
        style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
      />
      <div
        aria-hidden="true"
        className="mp-book-ribbon pointer-events-none absolute top-0 right-4 w-2.5 h-6 z-20 opacity-95 shadow-md"
        style={{ backgroundColor: pal.accent }}
      />

      {/* Enlarged Top Date Stamp */}
      <div
        className={`z-20 pl-8 pr-9 pt-4 flex items-start justify-between gap-2 ${
          isSplit ? 'absolute top-0 inset-x-0' : 'relative'
        }`}
      >
        {renderDateStamp(true)}
        {topRight && <div className="shrink-0 pt-0.5">{topRight}</div>}
      </div>

      {/* Main Typography Composition by Layout */}
      {isSplit ? (
        <div
          className="relative z-20 pl-8 pr-5 pt-2.5 pb-3.5 space-y-2.5"
          style={{ backgroundColor: pal.jacketBg }}
        >
          {renderHeadline(compact ? 'text-[20px] xl:text-[22px]' : 'text-[24px] xl:text-[26px]', 'text-left', true)}
          {bottomFooter && (
            <div
              className="pt-2 text-[10.5px] font-mono tabular-nums"
              style={{ borderTop: `1px solid ${pal.border}`, color: pal.inkMuted }}
            >
              {bottomFooter}
            </div>
          )}
        </div>
      ) : cover.layout === 'top-editorial' ? (
        <>
          <div className="relative z-10 pl-8 pr-5 pt-3 flex-1 flex flex-col justify-start">
            {renderHeadline(compact ? 'text-[21px] xl:text-[24px]' : 'text-[25px] xl:text-[28px]', 'text-left', true)}
          </div>
          {bottomFooter ? (
            <div
              className="relative z-10 pl-8 pr-5 pb-3.5 pt-2.5 text-[10.5px] font-mono tabular-nums"
              style={{ borderTop: '1px solid rgba(255,255,255,0.16)', color: 'rgba(249,248,245,0.82)' }}
            >
              {bottomFooter}
            </div>
          ) : (
            <div className="relative z-10 pb-3.5 pl-4 text-center text-[9.5px] font-mono tracking-[0.22em] text-white/65">
              TRADEMIND
            </div>
          )}
        </>
      ) : cover.layout === 'center-impact' ? (
        <>
          <div className="relative z-10 flex-1 flex items-center justify-center pl-7 pr-4 px-3">
            {renderHeadline(compact ? 'text-[22px] xl:text-[25px]' : 'text-[26px] xl:text-[29px]', 'text-center', true)}
          </div>
          {bottomFooter ? (
            <div
              className="relative z-10 pl-8 pr-5 pb-3.5 pt-2.5 text-[10.5px] font-mono tabular-nums"
              style={{ borderTop: '1px solid rgba(255,255,255,0.16)', color: 'rgba(249,248,245,0.82)' }}
            >
              {bottomFooter}
            </div>
          ) : (
            <div className="relative z-10 pb-3.5 pl-4 text-center text-[9.5px] font-mono tracking-[0.22em] text-white/65">
              TRADEMIND
            </div>
          )}
        </>
      ) : (
        /* bottom-poster & asymmetric-left */
        <div className="relative z-10 mt-auto pl-8 pr-5 pb-3.5 pt-4 space-y-2.5">
          {renderHeadline(
            compact ? 'text-[21px] xl:text-[24px]' : 'text-[25px] xl:text-[28px]',
            cover.layout === 'asymmetric-left' ? 'text-left' : 'text-center',
            true
          )}
          {bottomFooter ? (
            <div
              className="pt-2.5 text-[10.5px] font-mono tabular-nums"
              style={{ borderTop: '1px solid rgba(255,255,255,0.16)', color: 'rgba(249,248,245,0.82)' }}
            >
              {bottomFooter}
            </div>
          ) : (
            <div className="text-center text-[9.5px] font-mono tracking-[0.22em] text-white/65">
              TRADEMIND
            </div>
          )}
        </div>
      )}
    </div>
  );
}
