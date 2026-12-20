import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, StickyNote, Move, RotateCw } from 'lucide-react';
import { makeId } from '../lib/firebase';

export interface StickyNoteItem {
  id: string;
  text: string;
  color: StickyColorId;
  stamp: StampId;
  x: number; // percentage 0..76
  y: number; // percentage 0..72
  tilt: number; // degrees -6..6
  createdAt: string;
}

export type StickyColorId = 'butter' | 'mint' | 'blush' | 'sky' | 'lavender' | 'peach';
export type StampId = 'star' | 'target' | 'leaf' | 'bulb' | 'heart' | 'shield' | 'flame' | 'trophy' | 'compass';

interface StickyPalette {
  id: StickyColorId;
  label: string;
  bg: string;
  text: string;
  border: string;
  tape: string;
}

const STICKY_COLORS: StickyPalette[] = [
  { id: 'butter', label: 'Butter', bg: '#fef3c7', text: '#422006', border: '#fcd34d', tape: 'rgba(255,255,255,0.55)' },
  { id: 'mint', label: 'Mint', bg: '#d1fae5', text: '#064e3b', border: '#6ee7b7', tape: 'rgba(255,255,255,0.55)' },
  { id: 'blush', label: 'Blush', bg: '#ffe4e6', text: '#881337', border: '#fda4af', tape: 'rgba(255,255,255,0.55)' },
  { id: 'sky', label: 'Sky', bg: '#e0f2fe', text: '#0c4a6e', border: '#7dd3fc', tape: 'rgba(255,255,255,0.55)' },
  { id: 'lavender', label: 'Lavender', bg: '#ede9fe', text: '#3b0764', border: '#c4b5fd', tape: 'rgba(255,255,255,0.55)' },
  { id: 'peach', label: 'Peach', bg: '#ffedd5', text: '#7c2d12', border: '#fdba74', tape: 'rgba(255,255,255,0.55)' },
];

const STAMP_OPTIONS: { id: StampId; label: string }[] = [
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
  { id: 'leaf', label: 'Calm' },
  { id: 'bulb', label: 'Idea' },
  { id: 'target', label: 'Focus' },
  { id: 'shield', label: 'Rule' },
  { id: 'flame', label: 'Momentum' },
  { id: 'trophy', label: 'Win' },
  { id: 'compass', label: 'Bias' },
];

// Clean hand-drawn sticker stamp glyphs
function StickerStamp({ id, className = 'w-4 h-4' }: { id: StampId; className?: string }) {
  switch (id) {
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#f59e0b" stroke="#92400e" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M12 2.8l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17l-5.7 3 1.1-6.2-4.5-4.4 6.3-.9z" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#fb7185" stroke="#9f1239" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M12 20.5s-7.5-4.6-9.2-9.2C1.6 7.8 4.2 4.5 7.7 4.5c2 0 3.4 1.1 4.3 2.5.9-1.4 2.3-2.5 4.3-2.5 3.5 0 6.1 3.3 4.9 6.8-1.7 4.6-9.2 9.2-9.2 9.2z" />
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#34d399" stroke="#065f46" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14z" />
          <path d="M5 19l8-8" />
        </svg>
      );
    case 'bulb':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#fde047" stroke="#854d0e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.8.7 1.3 1.6 1.5 2.5h5c.2-.9.7-1.8 1.5-2.5A6 6 0 0012 3z" />
        </svg>
      );
    case 'target':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#0f766e" strokeWidth="1.8">
          <circle cx="12" cy="12" r="8.5" fill="#ccfbf1" />
          <circle cx="12" cy="12" r="4.8" />
          <circle cx="12" cy="12" r="1.8" fill="#0f766e" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#93c5fd" stroke="#1e3a8a" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
          <path d="M9 12l2 2 4-4" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#fb923c" stroke="#9a3412" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M12 3c2 4 6 5.5 6 10.5a6 6 0 11-12 0C6 10 8.5 8 10 6.5c0 2 1 3 1.5 3.5.5-2 0-4.5.5-7z" />
        </svg>
      );
    case 'trophy':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#fcd34d" stroke="#92400e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 4h8v5a4 4 0 01-8 0V4zM8 6H5v2a3 3 0 003 3M16 6h3v2a3 3 0 01-3 3M12 13v4M9 20h6M10 17h4" />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#c4b5fd" stroke="#4c1d95" strokeWidth="1.6" strokeLinejoin="round">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" fill="#4c1d95" />
        </svg>
      );
  }
}

const STICKY_KEY_PREFIX = 'trademind_stickies_v1_';

function loadStickies(entryId: string): StickyNoteItem[] {
  try {
    const raw = localStorage.getItem(`${STICKY_KEY_PREFIX}${entryId}`);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as StickyNoteItem[]) : [];
  } catch {
    return [];
  }
}

function saveStickies(entryId: string, items: StickyNoteItem[]) {
  try {
    localStorage.setItem(`${STICKY_KEY_PREFIX}${entryId}`, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

interface StickyNotesBoardProps {
  entryId: string;
  onStickyAdded?: () => void;
}

export function StickyNotesBoard({ entryId, onStickyAdded }: StickyNotesBoardProps) {
  const [notes, setNotes] = useState<StickyNoteItem[]>(() => loadStickies(entryId));
  const [draftColor, setDraftColor] = useState<StickyColorId>('butter');
  const [draftStamp, setDraftStamp] = useState<StampId>('star');
  const [draftText, setDraftText] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNotes(loadStickies(entryId));
  }, [entryId]);

  const commit = (next: StickyNoteItem[]) => {
    setNotes(next);
    saveStickies(entryId, next);
  };

  const handleAdd = () => {
    const text = draftText.trim();
    if (!text) return;
    const count = notes.length;
    const tilts = [-3, 2.5, -1.5, 3.5, -2.5, 1.5];
    const colPositions = [4, 34, 64];
    const newItem: StickyNoteItem = {
      id: makeId('stk'),
      text,
      color: draftColor,
      stamp: draftStamp,
      x: colPositions[count % 3],
      y: Math.min(62, 6 + Math.floor(count / 3) * 38),
      tilt: tilts[count % tilts.length],
      createdAt: new Date().toISOString(),
    };
    commit([...notes, newItem]);
    setDraftText('');
    onStickyAdded?.();
  };

  const handleUpdate = (id: string, patch: Partial<StickyNoteItem>) => {
    commit(notes.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  };

  const handleDelete = (id: string) => {
    commit(notes.filter((n) => n.id !== id));
  };

  const handleRotate = (id: string) => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    const nextTilt = target.tilt >= 4 ? -4 : target.tilt + 2;
    handleUpdate(id, { tilt: nextTilt });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, note: StickyNoteItem) => {
    if (!boardRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = boardRef.current.getBoundingClientRect();
    const curX = (note.x / 100) * rect.width;
    const curY = (note.y / 100) * rect.height;
    dragOffsetRef.current = { dx: e.clientX - rect.left - curX, dy: e.clientY - rect.top - curY };
    setDragId(note.id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, note: StickyNoteItem) => {
    if (dragId !== note.id || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left - dragOffsetRef.current.dx) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top - dragOffsetRef.current.dy) / rect.height) * 100;
    const x = Math.max(1, Math.min(68, rawX));
    const y = Math.max(1, Math.min(66, rawY));
    setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, x, y } : n)));
  };

  const handlePointerUp = () => {
    if (dragId) {
      saveStickies(entryId, notes);
      setDragId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Quick Add Sticky Composer */}
      <div className="mp-surface border mp-border rounded-2xl p-4 space-y-3 mp-shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="mp-muted font-medium">Paper:</span>
            <div className="flex items-center gap-1.5">
              {STICKY_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setDraftColor(c.id)}
                  title={c.label}
                  aria-label={`Sticky color ${c.label}`}
                  className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                    draftColor === c.id ? 'scale-125 ring-2 ring-[var(--mp-green)] ring-offset-1' : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c.bg, borderColor: c.border }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="mp-muted font-medium mr-1">Sticker:</span>
            {STAMP_OPTIONS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setDraftStamp(st.id)}
                title={st.label}
                aria-label={`Sticker ${st.label}`}
                className={`p-1.5 rounded-lg cursor-pointer transition-all ${
                  draftStamp === st.id ? 'mp-green-bg scale-110' : 'mp-surface-2 hover:opacity-100 opacity-75'
                }`}
              >
                <StickerStamp id={st.id} className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <input
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAdd())}
            placeholder="Jot a quick side-thought, reminder, or hunch to stick on this page…"
            className="flex-1 min-w-[200px] px-3.5 py-2 text-sm rounded-xl border border-transparent mp-surface-2 mp-text"
          />
          <button
            type="button"
            disabled={!draftText.trim()}
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
            style={{ backgroundColor: 'var(--mp-green)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Stick note</span>
          </button>
        </div>
      </div>

      {/* Interactive Pinboard / Paper Canvas */}
      {notes.length === 0 ? (
        <div className="rounded-2xl border border-dashed mp-border mp-surface/50 px-6 py-9 text-center space-y-1.5">
          <StickyNote className="w-5 h-5 mp-faint mx-auto" />
          <p className="text-xs font-medium mp-muted">No sticky notes stuck to this journal yet.</p>
          <p className="text-[11px] mp-faint">Add one above for extra thoughts, rules, or reminders — you can drag them around freely.</p>
        </div>
      ) : (
        <div
          ref={boardRef}
          className="relative min-h-[340px] md:min-h-[380px] rounded-2xl border mp-border mp-surface mp-chart-bg p-4 overflow-hidden select-none"
        >
          <p className="absolute top-3 right-4 font-hand text-sm mp-faint pointer-events-none">
            Drag stickies to arrange · {notes.length} stuck
          </p>

          {/* On mobile show neatly stacked grid; on md+ freeform draggable pinboard */}
          <div className="hidden md:block relative w-full h-[340px]">
            {notes.map((note) => {
              const pal = STICKY_COLORS.find((c) => c.id === note.color) || STICKY_COLORS[0];
              const isDragging = dragId === note.id;
              return (
                <div
                  key={note.id}
                  style={{
                    left: `${note.x}%`,
                    top: `${note.y}%`,
                    backgroundColor: pal.bg,
                    borderColor: pal.border,
                    color: pal.text,
                    transform: `rotate(${isDragging ? 0 : note.tilt}deg) scale(${isDragging ? 1.04 : 1})`,
                    zIndex: isDragging ? 30 : 10,
                  }}
                  className="mp-sticky-pop absolute w-56 rounded-lg border shadow-lg p-3.5 pt-5 space-y-2 transition-shadow"
                >
                  {/* Translucent washi tape strip */}
                  <div
                    onPointerDown={(e) => handlePointerDown(e, note)}
                    onPointerMove={(e) => handlePointerMove(e, note)}
                    onPointerUp={handlePointerUp}
                    title="Drag to move sticky note"
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 rounded-[3px] cursor-grab active:cursor-grabbing flex items-center justify-center shadow-sm border border-black/5"
                    style={{ backgroundColor: pal.tape, backdropFilter: 'blur(2px)' }}
                  >
                    <Move className="w-2.5 h-2.5 opacity-45" />
                  </div>

                  {/* Sticker badge + controls */}
                  <div className="flex items-center justify-between gap-2">
                    <StickerStamp id={note.stamp} className="w-5 h-5" />
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleRotate(note.id)}
                        className="p-1 rounded hover:bg-black/10 opacity-60 hover:opacity-100 cursor-pointer"
                        title="Tilt note"
                        aria-label="Tilt sticky note"
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(note.id)}
                        className="p-1 rounded hover:bg-black/10 opacity-60 hover:opacity-100 cursor-pointer"
                        title="Peel off sticky note"
                        aria-label="Delete sticky note"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    value={note.text}
                    onChange={(e) => handleUpdate(note.id, { text: e.target.value })}
                    rows={3}
                    className="w-full bg-transparent border-0 resize-none font-hand text-[19px] leading-snug focus:outline-none focus:ring-0 p-0"
                    style={{ color: pal.text }}
                  />
                </div>
              );
            })}
          </div>

          {/* Mobile responsive grid fallback */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 md:hidden">
            {notes.map((note) => {
              const pal = STICKY_COLORS.find((c) => c.id === note.color) || STICKY_COLORS[0];
              return (
                <div
                  key={note.id}
                  style={{
                    backgroundColor: pal.bg,
                    borderColor: pal.border,
                    color: pal.text,
                    transform: `rotate(${note.tilt * 0.4}deg)`,
                  }}
                  className="relative rounded-lg border shadow-md p-3.5 pt-5 space-y-2"
                >
                  <div
                    className="absolute -top-2 left-1/2 -translate-x-1/2 w-14 h-4 rounded-[3px] border border-black/5"
                    style={{ backgroundColor: pal.tape }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <StickerStamp id={note.stamp} className="w-5 h-5" />
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      className="p-1 rounded hover:bg-black/10 opacity-70 cursor-pointer"
                      aria-label="Delete sticky note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    value={note.text}
                    onChange={(e) => handleUpdate(note.id, { text: e.target.value })}
                    rows={3}
                    className="w-full bg-transparent border-0 resize-none font-hand text-[19px] leading-snug focus:outline-none p-0"
                    style={{ color: pal.text }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
