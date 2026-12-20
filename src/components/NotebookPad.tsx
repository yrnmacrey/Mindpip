import { useEffect, useState, type CSSProperties } from 'react';
import {
  PenLine,
  AlignJustify,
  Grid,
  CircleDot,
  FileText,
  Minus,
  Plus,
  Maximize2,
  Minimize2,
  ChevronDown,
} from 'lucide-react';

export type NotebookFontId = 'neat' | 'script' | 'signature' | 'serif' | 'type' | 'print';
export type NotebookPaperId = 'lined' | 'dotted' | 'grid' | 'blank';
export type NotebookFontSizeId = 'sm' | 'md' | 'lg' | 'xl';
export type NotebookPadSizeId = 'compact' | 'standard' | 'tall' | 'spacious';

export const NOTEBOOK_FONT_STORAGE_KEY = 'trademind_notebook_font_v1';
export const NOTEBOOK_PAPER_STORAGE_KEY = 'trademind_notebook_paper_v1';
export const NOTEBOOK_FONT_SIZE_STORAGE_KEY = 'trademind_notebook_font_size_v1';
export const NOTEBOOK_PAD_SIZE_STORAGE_KEY = 'trademind_notebook_pad_size_v1';

export const NOTEBOOK_FONTS: {
  id: NotebookFontId;
  label: string;
  sample: string;
  className: string;
  /** Base pixel scale multiplier so cursive & print fonts feel visually balanced. */
  basePx: number;
}[] = [
  { id: 'neat', label: 'Neat hand', sample: 'Aa', className: 'font-note-neat', basePx: 19 },
  { id: 'script', label: 'Flowing script', sample: 'Aa', className: 'font-note-script', basePx: 22 },
  { id: 'signature', label: 'Cursive', sample: 'Aa', className: 'font-note-signature', basePx: 20 },
  { id: 'serif', label: 'Book serif', sample: 'Aa', className: 'font-note-serif', basePx: 16 },
  { id: 'type', label: 'Typewriter', sample: 'Aa', className: 'font-note-type', basePx: 14.5 },
  { id: 'print', label: 'Clean print', sample: 'Aa', className: 'font-note-print', basePx: 15 },
];

export const NOTEBOOK_PAPERS: { id: NotebookPaperId; label: string; className: string; icon: typeof AlignJustify }[] = [
  { id: 'lined', label: 'Ruled', className: 'mp-pad-lined', icon: AlignJustify },
  { id: 'dotted', label: 'Dotted', className: 'mp-pad-dotted', icon: CircleDot },
  { id: 'grid', label: 'Grid', className: 'mp-pad-grid', icon: Grid },
  { id: 'blank', label: 'Blank', className: 'mp-pad-blank', icon: FileText },
];

export const NOTEBOOK_FONT_SIZES: { id: NotebookFontSizeId; label: string; pxDelta: number; linePitch: number }[] = [
  { id: 'sm', label: 'S', pxDelta: -2, linePitch: 28 },
  { id: 'md', label: 'M', pxDelta: 0, linePitch: 32 },
  { id: 'lg', label: 'L', pxDelta: 3, linePitch: 38 },
  { id: 'xl', label: 'XL', pxDelta: 6, linePitch: 44 },
];

export const NOTEBOOK_PAD_SIZES: { id: NotebookPadSizeId; label: string; extraRows: number }[] = [
  { id: 'compact', label: 'Compact', extraRows: 0 },
  { id: 'standard', label: 'Standard', extraRows: 2 },
  { id: 'tall', label: 'Tall', extraRows: 5 },
  { id: 'spacious', label: 'Spacious', extraRows: 9 },
];

interface NotebookStyleBarProps {
  font: NotebookFontId;
  paper: NotebookPaperId;
  fontSize: NotebookFontSizeId;
  padSize: NotebookPadSizeId;
  onFontChange: (next: NotebookFontId) => void;
  onPaperChange: (next: NotebookPaperId) => void;
  onFontSizeChange: (next: NotebookFontSizeId) => void;
  onPadSizeChange: (next: NotebookPadSizeId) => void;
}

export function NotebookStyleBar({
  font,
  paper,
  fontSize,
  padSize,
  onFontChange,
  onPaperChange,
  onFontSizeChange,
  onPadSizeChange,
}: NotebookStyleBarProps) {
  const fontSizeIdx = NOTEBOOK_FONT_SIZES.findIndex((s) => s.id === fontSize);
  const padSizeIdx = NOTEBOOK_PAD_SIZES.findIndex((s) => s.id === padSize);
  const currentFont = NOTEBOOK_FONTS.find((f) => f.id === font) || NOTEBOOK_FONTS[0];

  const stepFontSize = (dir: -1 | 1) => {
    const nextIdx = Math.min(NOTEBOOK_FONT_SIZES.length - 1, Math.max(0, (fontSizeIdx === -1 ? 1 : fontSizeIdx) + dir));
    onFontSizeChange(NOTEBOOK_FONT_SIZES[nextIdx].id);
  };

  const stepPadSize = (dir: -1 | 1) => {
    const nextIdx = Math.min(NOTEBOOK_PAD_SIZES.length - 1, Math.max(0, (padSizeIdx === -1 ? 1 : padSizeIdx) + dir));
    onPadSizeChange(NOTEBOOK_PAD_SIZES[nextIdx].id);
  };

  return (
    <div className="mp-pad-shell rounded-2xl border px-4 py-3 space-y-2.5">
      {/* Row 1: Font selector buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium mp-muted mr-1">
            <PenLine className="w-3.5 h-3.5 mp-green" />
            Font
          </span>
          <div className="relative sm:hidden">
            <select
              value={font}
              onChange={(e) => onFontChange(e.target.value as NotebookFontId)}
              aria-label="Choose notebook font"
              className={`appearance-none pl-3 pr-7 py-1.5 rounded-lg border mp-border mp-surface-2 mp-text text-sm cursor-pointer ${currentFont.className}`}
            >
              {NOTEBOOK_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 mp-faint pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>
          <div className="hidden sm:flex flex-wrap items-center gap-1">
            {NOTEBOOK_FONTS.map((f) => {
              const active = font === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFontChange(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap flex items-baseline gap-1.5 ${
                    active ? 'mp-green-bg font-semibold' : 'mp-muted hover:mp-surface-2 hover:mp-text'
                  }`}
                >
                  <span className={`${f.className} text-[15px] leading-none`}>{f.sample}</span>
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Paper style toggle */}
        <div className="flex items-center gap-1">
          {NOTEBOOK_PAPERS.map((p) => {
            const Icon = p.icon;
            const active = paper === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPaperChange(p.id)}
                title={`${p.label} paper`}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'mp-surface-2 mp-text font-semibold' : 'mp-faint hover:mp-text'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span className="hidden md:inline">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Text size stepper + Notepad height size controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t mp-border-subtle text-[11px]">
        <div className="flex items-center gap-2">
          <span className="mp-muted font-medium">Text size</span>
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg mp-surface-2">
            <button
              type="button"
              onClick={() => stepFontSize(-1)}
              disabled={fontSizeIdx <= 0}
              aria-label="Decrease writing font size"
              className="px-2 py-1 rounded-md mp-muted hover:mp-text hover:mp-surface disabled:opacity-35 cursor-pointer font-semibold"
            >
              A−
            </button>
            <span className="px-2 font-mono font-semibold mp-text tabular-nums min-w-[28px] text-center">
              {NOTEBOOK_FONT_SIZES[fontSizeIdx]?.label || 'M'}
            </span>
            <button
              type="button"
              onClick={() => stepFontSize(1)}
              disabled={fontSizeIdx >= NOTEBOOK_FONT_SIZES.length - 1}
              aria-label="Increase writing font size"
              className="px-2 py-1 rounded-md mp-muted hover:mp-text hover:mp-surface disabled:opacity-35 cursor-pointer font-semibold"
            >
              A+
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mp-muted font-medium">Notepad size</span>
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg mp-surface-2">
            <button
              type="button"
              onClick={() => stepPadSize(-1)}
              disabled={padSizeIdx <= 0}
              aria-label="Shrink all notepads"
              title="Smaller notepads"
              className="p-1.5 rounded-md mp-muted hover:mp-text hover:mp-surface disabled:opacity-35 cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            {NOTEBOOK_PAD_SIZES.map((s) => {
              const active = padSize === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onPadSizeChange(s.id)}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'mp-surface mp-text font-semibold shadow-sm' : 'mp-faint hover:mp-text'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => stepPadSize(1)}
              disabled={padSizeIdx >= NOTEBOOK_PAD_SIZES.length - 1}
              aria-label="Enlarge all notepads"
              title="Larger notepads"
              className="p-1.5 rounded-md mp-muted hover:mp-text hover:mp-surface disabled:opacity-35 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface NotebookPadProps {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  rows?: number;
  font: NotebookFontId;
  paper: NotebookPaperId;
  fontSize?: NotebookFontSizeId;
  padSize?: NotebookPadSizeId;
  showWordCount?: boolean;
  /** Optional larger page styling for the main free-form personal reflection. */
  featured?: boolean;
  /** Optional read-only state (e.g. locked Sunday snapshot pages). */
  disabled?: boolean;
}

export function NotebookPad({
  label,
  hint,
  value,
  onChange,
  placeholder,
  rows = 4,
  font,
  paper,
  fontSize = 'md',
  padSize = 'standard',
  showWordCount = false,
  featured = false,
  disabled = false,
}: NotebookPadProps) {
  const [extraRows, setExtraRows] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  const fontMeta = NOTEBOOK_FONTS.find((f) => f.id === font) || NOTEBOOK_FONTS[0];
  const paperMeta = NOTEBOOK_PAPERS.find((p) => p.id === paper) || NOTEBOOK_PAPERS[0];
  const fontSizeMeta = NOTEBOOK_FONT_SIZES.find((s) => s.id === fontSize) || NOTEBOOK_FONT_SIZES[1];
  const padSizeMeta = NOTEBOOK_PAD_SIZES.find((s) => s.id === padSize) || NOTEBOOK_PAD_SIZES[1];

  const computedFontPx = Math.max(13, fontMeta.basePx + fontSizeMeta.pxDelta + (featured && font === 'serif' ? 1 : 0));
  const computedRows = Math.max(3, rows + padSizeMeta.extraRows + extraRows);
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  const textareaStyle = {
    fontSize: `${computedFontPx}px`,
    '--mp-line-pitch': `${fontSizeMeta.linePitch}px`,
    minHeight: expanded ? '62vh' : `${computedRows * fontSizeMeta.linePitch + 20}px`,
  } as CSSProperties;

  return (
    <>
      {expanded && (
        <div
          aria-hidden="true"
          onClick={() => setExpanded(false)}
          className="fixed inset-0 z-[79] bg-black/45 backdrop-blur-[2px]"
        />
      )}
      <div
        className={`mp-pad-shell rounded-2xl border overflow-hidden transition-shadow ${
          expanded ? 'fixed inset-4 md:inset-8 z-[80] flex flex-col shadow-2xl' : ''
        }`}
      >
        {/* Tactile top notepad header strip with binding dots + per-pad resize controls */}
        <div className="mp-pad-header px-4 py-2 border-b flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div aria-hidden="true" className="hidden sm:flex items-center gap-1.5 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-20" />
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-20" />
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-20" />
            </div>
            <span
              className={`truncate font-medium ${featured ? 'text-xs font-semibold' : 'text-[11.5px]'}`}
              style={{ color: 'var(--mp-pad-ink)' }}
            >
              {label}
            </span>
            {hint && (
              <span className="hidden md:inline font-hand text-[15px] leading-none mp-green truncate">
                {hint}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {showWordCount && (
              <span className="text-[10.5px] font-mono mp-faint tabular-nums mr-1">
                {wordCount} {wordCount === 1 ? 'word' : 'words'}
              </span>
            )}
            {!expanded && (
              <>
                <button
                  type="button"
                  onClick={() => setExtraRows((r) => Math.max(-(rows - 2), r - 3))}
                  aria-label={`Shrink ${label} notepad`}
                  title="Make notepad shorter"
                  className="p-1 rounded-md mp-faint hover:mp-surface-2 hover:mp-text cursor-pointer transition-colors"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setExtraRows((r) => Math.min(24, r + 3))}
                  aria-label={`Grow ${label} notepad`}
                  title="Make notepad taller"
                  className="p-1 rounded-md mp-faint hover:mp-surface-2 hover:mp-text cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? `Exit full page for ${label}` : `Expand ${label} to full page`}
              title={expanded ? 'Return to journal (Esc)' : 'Expand to full page'}
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md mp-faint hover:mp-surface-2 hover:mp-text cursor-pointer transition-colors text-[10.5px]"
            >
              {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3 h-3" />}
              {expanded && <span className="font-medium">Done</span>}
            </button>
          </div>
        </div>

        {/* Actual ruled / dotted / grid / blank writing pad */}
        <textarea
          rows={computedRows}
          value={value}
          readOnly={disabled}
          onChange={(e) => {
            if (!disabled) onChange(e.target.value);
          }}
          placeholder={disabled ? 'No note recorded before locking.' : placeholder}
          style={textareaStyle}
          className={`mp-pad-input w-full pr-5 block ${paperMeta.className} ${fontMeta.className} ${
            expanded ? 'flex-1 overflow-y-auto' : ''
          } ${disabled ? 'opacity-80 cursor-default' : ''}`}
        />
      </div>
    </>
  );
}
