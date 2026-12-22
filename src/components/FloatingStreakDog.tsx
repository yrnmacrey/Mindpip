import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Heart, Pause, Play, X } from 'lucide-react';
import {
  computeStreakFromDates,
  getPetStageInfo,
  loadPetState,
  recordPetActivity,
  type PetMood,
  type StreakPetState,
} from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';

interface FloatingStreakDogProps {
  uid?: string | null;
  entryDates?: string[];
}

interface Point {
  x: number;
  y: number;
}

const DOG_SIZE = 78;
const MARGIN = 22;

function getSafeWaypoints(): Point[] {
  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  const maxX = Math.max(MARGIN, vw - DOG_SIZE - MARGIN);
  const maxY = Math.max(MARGIN, vh - DOG_SIZE - MARGIN - 12);
  const leftSafe = vw >= 768 ? 228 : MARGIN;
  const topSafe = 66;

  // Deliberate perimeter & airy edge spots so the pup hovers around without covering writing areas
  return [
    { x: maxX, y: maxY },
    { x: maxX, y: Math.max(topSafe, Math.round(vh * 0.52)) },
    { x: Math.max(leftSafe, Math.round(vw * 0.72)), y: maxY },
    { x: maxX - 18, y: Math.max(topSafe, 118) },
    { x: Math.max(leftSafe, Math.round(vw * 0.52)), y: maxY },
    { x: Math.max(leftSafe, Math.min(maxX, vw >= 768 ? 250 : MARGIN)), y: maxY },
  ];
}

export function FloatingStreakDog({ uid, entryDates = [] }: FloatingStreakDogProps) {
  const [pet, setPet] = useState<StreakPetState>(() => loadPetState(uid));
  const [pos, setPos] = useState<Point>(() => {
    const pts = getSafeWaypoints();
    return pts[0];
  });
  const [facingLeft, setFacingLeft] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [mood, setMood] = useState<PetMood>('happy');
  const [pose, setPose] = useState<'idle' | 'bounce' | 'celebrate' | 'wave'>('idle');
  const [bubble, setBubble] = useState<string | null>(null);
  const [heartKey, setHeartKey] = useState(0);
  const [showHeart, setShowHeart] = useState(false);
  const [look, setLook] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const waypointRef = useRef(0);
  const dragStartRef = useRef<{ px: number; py: number; ox: number; oy: number; moved: boolean } | null>(null);
  const pauseUntilRef = useRef(0);
  const bubbleTimerRef = useRef<number | null>(null);
  const prevXpRef = useRef(pet.totalXp);
  const posRef = useRef(pos);
  posRef.current = pos;

  const streak = useMemo(() => computeStreakFromDates(entryDates), [entryDates]);
  const { current } = useMemo(() => getPetStageInfo(streak, pet.totalXp), [streak, pet.totalXp]);
  const motionAllowed = pet.motionEnabled;

  const flashBubble = useCallback((text: string, ms = 3600) => {
    setBubble(text);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setBubble(null), ms);
  }, []);

  const triggerJoy = useCallback((celebration = false, message?: string) => {
    setMood(celebration ? 'celebrating' : 'excited');
    setPose(celebration ? 'celebrate' : 'bounce');
    setHeartKey((k) => k + 1);
    setShowHeart(true);
    if (message) flashBubble(message, celebration ? 4600 : 3400);
    window.setTimeout(() => {
      setShowHeart(false);
      setPose('idle');
      setMood('happy');
    }, celebration ? 2200 : 950);
  }, [flashBubble]);

  // Keep synced with user account & global pet state events
  useEffect(() => {
    const loaded = loadPetState(uid);
    setPet(loaded);
    prevXpRef.current = loaded.totalXp;
  }, [uid]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<StreakPetState>).detail;
      if (!detail) return;
      const gained = detail.totalXp - prevXpRef.current;
      prevXpRef.current = detail.totalXp;
      setPet(detail);
      // Celebrate real journaling progress (not just clicking the dog)
      if (gained >= 10) {
        triggerJoy(true, detail.lastCheer);
      }
    };
    window.addEventListener('trademind-pet-updated', handler);
    return () => window.removeEventListener('trademind-pet-updated', handler);
  }, [triggerJoy]);

  // Gentle greeting wave on first appear
  useEffect(() => {
    if (!motionAllowed) return;
    setPose('wave');
    const t = window.setTimeout(() => setPose('idle'), 1900);
    return () => window.clearTimeout(t);
  }, [motionAllowed]);

  // Keep dog inside viewport on window resize
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setPos((prev) => ({
        x: Math.min(Math.max(MARGIN, prev.x), Math.max(MARGIN, vw - DOG_SIZE - MARGIN)),
        y: Math.min(Math.max(60, prev.y), Math.max(60, vh - DOG_SIZE - MARGIN - 12)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Gentle continuous hovering & gliding around screen perimeter
  useEffect(() => {
    if (!motionAllowed || paused || hidden || dragging) return;
    const step = () => {
      if (Date.now() < pauseUntilRef.current || hovered) return;
      const pts = getSafeWaypoints();
      const nextIdx = (waypointRef.current + 1) % pts.length;
      const target = pts[nextIdx];
      waypointRef.current = nextIdx;
      // Add tiny organic variation so the hover path never feels robotic
      const jitterX = Math.round((Math.random() - 0.5) * 28);
      const jitterY = Math.round((Math.random() - 0.5) * 22);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const finalX = Math.min(Math.max(MARGIN, target.x + jitterX), Math.max(MARGIN, vw - DOG_SIZE - MARGIN));
      const finalY = Math.min(Math.max(62, target.y + jitterY), Math.max(62, vh - DOG_SIZE - MARGIN - 12));
      setFacingLeft(finalX < posRef.current.x - 10);
      setPos({ x: finalX, y: finalY });
    };

    const initialTimer = window.setTimeout(step, 2600);
    const interval = window.setInterval(step, 6800);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [motionAllowed, paused, hidden, dragging, hovered]);

  // Smooth cursor eye tracking
  useEffect(() => {
    if (hidden) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const cx = posRef.current.x + DOG_SIZE / 2;
        const cy = posRef.current.y + DOG_SIZE / 2;
        const dx = (e.clientX - cx) / 220;
        const dy = (e.clientY - cy) / 220;
        setLook({
          x: Math.max(-1, Math.min(1, dx)) * (facingLeft ? -1 : 1),
          y: Math.max(-1, Math.min(1, dy)),
        });
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [hidden, facingLeft]);

  // Pointer drag support so the user can move their dog anywhere on screen
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      px: e.clientX,
      py: e.clientY,
      ox: pos.x,
      oy: pos.y,
      moved: false,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    if (!start.moved && Math.hypot(dx, dy) > 6) {
      start.moved = true;
    }
    if (start.moved) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nx = Math.min(Math.max(8, start.ox + dx), Math.max(8, vw - DOG_SIZE - 8));
      const ny = Math.min(Math.max(48, start.oy + dy), Math.max(48, vh - DOG_SIZE - 8));
      setFacingLeft(nx < posRef.current.x);
      setPos({ x: nx, y: ny });
    }
  };

  const handlePointerUp = () => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDragging(false);
    if (!start) return;
    if (start.moved) {
      // Chill where the user dropped it for 20s before gently drifting again
      pauseUntilRef.current = Date.now() + 20000;
    } else {
      const next = recordPetActivity(uid, 'pet', entryDates);
      setPet(next);
      triggerJoy(false, next.lastCheer);
    }
  };

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => {
          setHidden(false);
          triggerJoy(false, `Woof! ${pet.petName} is back!`);
        }}
        title={`Call ${pet.petName} back`}
        aria-label={`Show ${pet.petName}`}
        className="fixed bottom-4 right-4 z-[75] mp-surface border mp-border rounded-full p-2 mp-shadow hover:scale-105 transition-transform cursor-pointer flex items-center gap-1.5"
      >
        <StreakPetCharacter stage={current.stage} size={28} reduceMotion />
      </button>
    );
  }

  // Flip speech bubble orientation so it always stays inside viewport bounds
  const nearTop = pos.y < 120;
  const nearLeft = pos.x < 180;

  return (
    <div className="fixed inset-0 pointer-events-none z-[75] overflow-hidden" aria-live="polite">
      <div
        className="absolute top-0 left-0 will-change-transform"
        style={{
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
          transition: dragging
            ? 'none'
            : motionAllowed
              ? 'transform 4.2s cubic-bezier(0.37, 0, 0.63, 1)'
              : 'transform 260ms ease',
        }}
      >
        <div
          className="relative pointer-events-auto group select-none"
          onMouseEnter={() => {
            setHovered(true);
            if (pose === 'idle') setMood('curious');
          }}
          onMouseLeave={() => {
            setHovered(false);
            if (pose === 'idle') setMood('happy');
          }}
        >
          {/* Floating Speech Bubble */}
          {bubble && (
            <div
              className={`absolute ${nearTop ? 'top-full mt-2' : 'bottom-full mb-2'} ${
                nearLeft ? 'left-0' : 'right-0'
              } w-52 px-3.5 py-2 rounded-2xl mp-surface border mp-border mp-shadow text-xs mp-text leading-snug pointer-events-none mp-panel-enter`}
            >
              <p className="font-medium">{bubble}</p>
            </div>
          )}

          {/* Tiny Hover Controls (Pin/Resume & Hide) */}
          <div
            className={`absolute -top-2 -right-1 flex items-center gap-1 transition-opacity duration-200 z-10 ${
              hovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPaused((v) => !v);
                flashBubble(paused ? `${pet.petName} is roaming again!` : `${pet.petName} will stay right here.`, 2200);
              }}
              title={paused ? 'Resume hovering around' : 'Stay in place'}
              aria-label={paused ? 'Resume hovering' : 'Pause hovering'}
              className="p-1 rounded-full mp-surface border mp-border mp-muted hover:mp-green mp-shadow-sm cursor-pointer"
            >
              {paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setHidden(true);
              }}
              title={`Tuck ${pet.petName} away`}
              aria-label={`Hide ${pet.petName}`}
              className="p-1 rounded-full mp-surface border mp-border mp-muted hover:mp-red mp-shadow-sm cursor-pointer"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>

          {/* Floating Pink Heart Sparkle when petted or celebrating */}
          {showHeart && (
            <span
              key={heartKey}
              className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-rose-400 mp-dog-heart"
            >
              <Heart className="w-4 h-4 fill-rose-400" />
            </span>
          )}

          {/* Draggable / Clickable Animated Hovering Dog */}
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title={`Click to pet ${pet.petName} · Drag to move`}
            aria-label={`${pet.petName}, your ${streak}-day streak dog`}
            className={`block touch-none focus:outline-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.22)] transition-transform duration-200 ${
              dragging ? 'cursor-grabbing scale-110' : 'cursor-grab hover:scale-105'
            }`}
          >
            <div
              className="transition-transform duration-500"
              style={{ transform: facingLeft ? 'scaleX(-1)' : 'scaleX(1)' }}
            >
              <StreakPetCharacter
                stage={current.stage}
                size={DOG_SIZE}
                pose={pose}
                mood={mood}
                lookX={look.x}
                lookY={look.y}
                hovering
                reduceMotion={!motionAllowed}
              />
            </div>
          </button>

          {/* Compact Streak Tag shown gently on hover */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 -bottom-2 px-2 py-0.5 rounded-full mp-surface border mp-border mp-shadow-sm inline-flex items-center gap-1 text-[10px] font-mono whitespace-nowrap transition-opacity duration-200 pointer-events-none ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-semibold mp-text">{pet.petName}</span>
            <span className="inline-flex items-center gap-0.5 mp-green font-semibold tabular-nums">
              <Flame className="w-2.5 h-2.5" />
              {streak}d
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
