import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { AttachmentMeta } from '../types/mindpip';
import { formatBytes } from '../lib/format';

export interface LightboxItem {
  url: string;
  meta: AttachmentMeta;
  label?: string;
}

interface ScreenshotLightboxProps {
  items: LightboxItem[];
  initialIndex: number;
  onClose: () => void;
}

type ViewMode = 'fit' | 'wide' | 'zoom';

/** Full-screen edge-to-edge screenshot viewer shared by Journal & Weekly Prep. */
export function ScreenshotLightbox({ items, initialIndex, onClose }: ScreenshotLightboxProps) {
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1))
  );
  const [mode, setMode] = useState<ViewMode>('fit');

  const safeIndex = Math.min(Math.max(0, index), Math.max(0, items.length - 1));
  const current = items[safeIndex];
  const hasMultiple = items.length > 1;

  useEffect(() => {
    setIndex(Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1)));
    setMode('fit');
  }, [initialIndex, items.length]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && hasMultiple) {
        setIndex((i) => (i + 1) % items.length);
      } else if (e.key === 'ArrowLeft' && hasMultiple) {
        setIndex((i) => (i - 1 + items.length) % items.length);
      } else if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setMode((m) => (m === 'fit' ? 'wide' : 'fit'));
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [hasMultiple, items.length, onClose]);

  if (!current) return null;

  const goPrev = () => setIndex((i) => (i - 1 + items.length) % items.length);
  const goNext = () => setIndex((i) => (i + 1) % items.length);

  const cycleDoubleClick = () => {
    setMode((m) => (m === 'fit' ? 'wide' : 'fit'));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.meta.caption || current.meta.name}
      className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-sm flex flex-col mp-backdrop-enter"
      onClick={() => {
        if (mode === 'fit') onClose();
      }}
    >
      {/* Top full-width control bar */}
      <header
        onClick={(e) => e.stopPropagation()}
        className="shrink-0 w-full px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/70 text-white"
      >
        <div className="min-w-0 flex items-center gap-3">
          {current.label && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/25 text-[11px] font-medium shrink-0">
              {current.label}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate text-white">
              {current.meta.caption || current.meta.name}
            </p>
            <p className="text-[11px] text-white/55 font-mono tabular-nums flex items-center gap-2">
              {hasMultiple && (
                <span>
                  {safeIndex + 1} / {items.length}
                </span>
              )}
              <span>{formatBytes(current.meta.sizeBytes)}</span>
              <span className="hidden sm:inline text-white/40">
                Double-click chart to toggle end-to-end width · Esc to close
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center rounded-xl border border-white/15 bg-white/5 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode('fit')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                mode === 'fit' ? 'bg-white text-black font-semibold' : 'text-white/75 hover:text-white'
              }`}
              title="Fit whole screenshot on screen"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Fit</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('wide')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                mode === 'wide' ? 'bg-white text-black font-semibold' : 'text-white/75 hover:text-white'
              }`}
              title="Stretch screenshot from end to end"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">End-to-end</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('zoom')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                mode === 'zoom' ? 'bg-white text-black font-semibold' : 'text-white/75 hover:text-white'
              }`}
              title="Zoom in for candle details"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">150%</span>
            </button>
          </div>

          <a
            href={current.url}
            download={current.meta.name}
            className="p-2 rounded-xl border border-white/15 bg-white/5 text-white/85 hover:text-white hover:bg-white/15 transition-colors"
            title="Download screenshot"
            aria-label="Download screenshot"
          >
            <Download className="w-4 h-4" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/25 transition-colors cursor-pointer"
            title="Close preview (Esc)"
            aria-label="Close preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main edge-to-edge screenshot stage */}
      <div className="relative flex-1 min-h-0 w-full overflow-auto">
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label="Previous screenshot"
              className="fixed left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 p-2.5 sm:p-3 rounded-full bg-black/65 hover:bg-black/90 text-white border border-white/20 backdrop-blur-sm transition-colors cursor-pointer shadow-lg"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label="Next screenshot"
              className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10 p-2.5 sm:p-3 rounded-full bg-black/65 hover:bg-black/90 text-white border border-white/20 backdrop-blur-sm transition-colors cursor-pointer shadow-lg"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        <div
          className={
            mode === 'fit'
              ? 'w-full h-full flex items-center justify-center p-1 sm:p-3'
              : 'w-full min-h-full flex items-start justify-start p-0'
          }
        >
          <img
            src={current.url}
            alt={current.meta.caption || current.meta.name}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={cycleDoubleClick}
            referrerPolicy="no-referrer"
            className={
              mode === 'fit'
                ? 'w-full h-full max-w-full max-h-full object-contain select-none cursor-zoom-in'
                : mode === 'wide'
                  ? 'w-full h-auto max-w-none block select-none cursor-zoom-out'
                  : 'w-[155%] min-w-[1100px] h-auto max-w-none block select-none cursor-zoom-out'
            }
          />
        </div>
      </div>

      {/* Bottom thumbnail strip when multiple screenshots are present */}
      {hasMultiple && (
        <footer
          onClick={(e) => e.stopPropagation()}
          className="shrink-0 w-full px-4 py-2.5 border-t border-white/10 bg-black/75 flex items-center justify-center gap-2 overflow-x-auto"
        >
          {items.map((item, i) => {
            const active = i === safeIndex;
            return (
              <button
                key={`${item.meta.id}-${i}`}
                type="button"
                onClick={() => setIndex(i)}
                className={`relative shrink-0 h-12 w-20 sm:h-14 sm:w-24 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                  active
                    ? 'border-emerald-400 ring-2 ring-emerald-400/40 opacity-100 scale-[1.03]'
                    : 'border-white/15 opacity-55 hover:opacity-90'
                }`}
                title={item.meta.caption || item.meta.name}
              >
                <img
                  src={item.url}
                  alt={item.meta.caption || item.meta.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </button>
            );
          })}
        </footer>
      )}
    </div>
  );
}
