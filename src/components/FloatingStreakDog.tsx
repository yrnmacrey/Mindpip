import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Heart, Pause, Play, Shuffle, X } from 'lucide-react';
import {
  computeStreakFromDates,
  getPetStageInfo,
  getSpeciesInfo,
  loadPetState,
  recordPetActivity,
  type CompanionEventPayload,
  type PetMood,
  type StreakPetState,
} from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';
import { StreakPet3D, type Pet3DPose } from './StreakPet3D';
import type { ActingAction } from '../lib/pet3d/animationEngine';

interface FloatingStreakDogProps {
  uid?: string | null;
  entryDates?: string[];
}

interface Spot {
  x: number;
  y: number;
  facingLeft: boolean;
}

const PET_SIZE = 82;
const MARGIN = 22;

function getSafeSpots(): Spot[] {
  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  const maxX = Math.max(MARGIN, vw - PET_SIZE - MARGIN);
  const maxY = Math.max(MARGIN, vh - PET_SIZE - MARGIN - 12);
  const leftSafe = vw >= 768 ? 236 : MARGIN;
  const topSafe = 78;

  // Distinct calm edge perches so your companion pops up in varied corners without hovering across text
  return [
    { x: maxX, y: maxY, facingLeft: true },
    { x: leftSafe, y: maxY, facingLeft: false },
    { x: maxX, y: Math.max(topSafe, Math.round(vh * 0.42)), facingLeft: true },
    { x: maxX - 12, y: topSafe + 18, facingLeft: true },
    { x: Math.max(leftSafe, Math.round(vw * 0.72)), y: maxY, facingLeft: true },
    { x: Math.max(leftSafe, Math.round(vw * 0.48)), y: maxY, facingLeft: false },
    { x: leftSafe, y: Math.max(topSafe, Math.round(vh * 0.56)), facingLeft: false },
  ];
}

export function FloatingStreakDog({ uid, entryDates = [] }: FloatingStreakDogProps) {
  const [pet, setPet] = useState<StreakPetState>(() => loadPetState(uid));
  const [spot, setSpot] = useState<Spot>(() => getSafeSpots()[0]);
  const [phase, setPhase] = useState<'visible' | 'leaving' | 'entering'>('entering');
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [mood, setMood] = useState<PetMood>('happy');
  const [pose, setPose] = useState<Pet3DPose>('wave');
  const [actionSeq, setActionSeq] = useState(0);
  const [actionName, setActionName] = useState<ActingAction>('wave');
  const [dragVelX, setDragVelX] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const [heartKey, setHeartKey] = useState(0);
  const [showHeart, setShowHeart] = useState(false);
  const [look, setLook] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const spotIdxRef = useRef(0);
  const dragStartRef = useRef<{ px: number; py: number; ox: number; oy: number; lastX: number; lastT: number; moved: boolean } | null>(null);
  const pauseUntilRef = useRef(0);
  const bubbleTimerRef = useRef<number | null>(null);
  const relocTimerRef = useRef<number | null>(null);
  const prevXpRef = useRef(pet.totalXp);
  const spotRef = useRef(spot);
  spotRef.current = spot;

  const speciesInfo = useMemo(() => getSpeciesInfo(pet.species), [pet.species]);
  const streak = useMemo(() => computeStreakFromDates(entryDates), [entryDates]);
  const { current } = useMemo(() => getPetStageInfo(streak, pet.totalXp), [streak, pet.totalXp]);
  const motionAllowed = pet.motionEnabled;

  const flashBubble = useCallback((text: string, ms = 3600) => {
    setBubble(text);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setBubble(null), ms);
  }, []);

  const triggerJoy = useCallback(
    (celebration = false, message?: string, action?: ActingAction) => {
      const nextAct: ActingAction = action || (celebration ? 'celebrate' : 'boop');
      setMood(celebration ? 'celebrating' : 'excited');
      setPose(celebration ? 'celebrate' : nextAct === 'boop' ? 'boop' : 'bounce');
      setActionName(nextAct);
      setActionSeq((s) => s + 1);
      setHeartKey((k) => k + 1);
      setShowHeart(true);
      if (message) flashBubble(message, celebration ? 4600 : 3400);
      window.setTimeout(() => {
        setShowHeart(false);
        setPose('idle');
        setMood('happy');
      }, celebration ? 2200 : 950);
    },
    [flashBubble]
  );

  // Smoothly pop out, relocate instantly to a different safe spot, and pop back in
  const hopToAnotherSpot = useCallback(() => {
    const spots = getSafeSpots();
    if (spots.length < 2) return;
    let nextIdx = Math.floor(Math.random() * spots.length);
    if (nextIdx === spotIdxRef.current) {
      nextIdx = (spotIdxRef.current + 1) % spots.length;
    }
    spotIdxRef.current = nextIdx;
    const chosen = spots[nextIdx];
    const jitterX = Math.round((Math.random() - 0.5) * 20);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const finalSpot: Spot = {
      x: Math.min(Math.max(MARGIN, chosen.x + jitterX), Math.max(MARGIN, vw - PET_SIZE - MARGIN)),
      y: Math.min(Math.max(72, chosen.y), Math.max(72, vh - PET_SIZE - MARGIN - 12)),
      facingLeft: chosen.facingLeft,
    };

    setBubble(null);
    setPhase('leaving');
    if (relocTimerRef.current) window.clearTimeout(relocTimerRef.current);
    relocTimerRef.current = window.setTimeout(() => {
      setSpot(finalSpot);
      setPhase('entering');
      setPose('wave');
      relocTimerRef.current = window.setTimeout(() => {
        setPhase('visible');
        setPose('idle');
      }, 1100);
    }, 280);
  }, []);

  // Sync with account changes & global pet updates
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
      if (gained >= 10) {
        triggerJoy(true, detail.lastCheer);
      }
    };
    window.addEventListener('trademind-pet-updated', handler);

    const onContextEvent = (e: Event) => {
      const payload = (e as CustomEvent<CompanionEventPayload>).detail;
      if (!payload) return;
      setMood(payload.mood);
      setPose(payload.action);
      setActionName(payload.action);
      setActionSeq((s) => s + 1);
      flashBubble(payload.message, 4600);
      if (payload.mood === 'celebrating') {
        setHeartKey((k) => k + 1);
        setShowHeart(true);
      }
      window.setTimeout(() => {
        setShowHeart(false);
        setPose('idle');
        setMood('happy');
      }, 2600);
    };
    window.addEventListener('trademind-pet-event', onContextEvent);

    return () => {
      window.removeEventListener('trademind-pet-updated', handler);
      window.removeEventListener('trademind-pet-event', onContextEvent);
    };
  }, [triggerJoy, flashBubble]);

  // Initial friendly greeting pop-in settle
  useEffect(() => {
    const t = window.setTimeout(() => {
      setPhase('visible');
      setPose('idle');
    }, 1500);
    return () => window.clearTimeout(t);
  }, []);

  // Keep inside viewport on resize
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setSpot((prev) => ({
        ...prev,
        x: Math.min(Math.max(MARGIN, prev.x), Math.max(MARGIN, vw - PET_SIZE - MARGIN)),
        y: Math.min(Math.max(66, prev.y), Math.max(66, vh - PET_SIZE - MARGIN - 12)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Periodically vanish & reappear in a different spot — respects autonomous toggle & pauses while user types!
  useEffect(() => {
    if (!motionAllowed || !pet.autonomousEnabled || paused || hidden || dragging) return;
    const interval = window.setInterval(() => {
      if (Date.now() < pauseUntilRef.current || hovered || bubble) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) {
        return;
      }
      hopToAnotherSpot();
    }, 14500);
    return () => window.clearInterval(interval);
  }, [motionAllowed, pet.autonomousEnabled, paused, hidden, dragging, hovered, bubble, hopToAnotherSpot]);

  // Smooth cursor eye tracking
  useEffect(() => {
    if (hidden) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const cx = spotRef.current.x + PET_SIZE / 2;
        const cy = spotRef.current.y + PET_SIZE / 2;
        const dx = (e.clientX - cx) / 220;
        const dy = (e.clientY - cy) / 220;
        setLook({
          x: Math.max(-1, Math.min(1, dx)) * (spotRef.current.facingLeft ? -1 : 1),
          y: Math.max(-1, Math.min(1, dy)),
        });
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [hidden]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      px: e.clientX,
      py: e.clientY,
      ox: spot.x,
      oy: spot.y,
      lastX: e.clientX,
      lastT: performance.now(),
      moved: false,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    const now = performance.now();
    const dt = Math.max(8, now - start.lastT);
    const vx = ((e.clientX - start.lastX) / dt) * 16;
    start.lastX = e.clientX;
    start.lastT = now;

    if (!start.moved && Math.hypot(dx, dy) > 6) {
      start.moved = true;
    }
    if (start.moved) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nx = Math.min(Math.max(8, start.ox + dx), Math.max(8, vw - PET_SIZE - 8));
      const ny = Math.min(Math.max(52, start.oy + dy), Math.max(52, vh - PET_SIZE - 8));
      setDragVelX(Math.max(-18, Math.min(18, vx)));
      setSpot({ x: nx, y: ny, facingLeft: nx > vw * 0.5 });
    }
  };

  const handlePointerUp = () => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDragging(false);
    setDragVelX(0);
    if (!start) return;
    if (start.moved) {
      pauseUntilRef.current = Date.now() + 26000;
      // Play cute landing bounce settle when dropped!
      setActionName('jump');
      setActionSeq((s) => s + 1);
    } else {
      const next = recordPetActivity(uid, 'pet', entryDates);
      setPet(next);
      triggerJoy(false, next.lastCheer, Math.random() < 0.35 ? 'spin' : 'boop');
    }
  };

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (relocTimerRef.current) window.clearTimeout(relocTimerRef.current);
    };
  }, []);

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => {
          setHidden(false);
          setPhase('entering');
          triggerJoy(false, `${pet.petName} is back!`);
          window.setTimeout(() => setPhase('visible'), 900);
        }}
        title={`Call ${pet.petName} back`}
        aria-label={`Show ${pet.petName}`}
        className="fixed bottom-4 right-4 z-[75] mp-surface border mp-border rounded-full p-2 mp-shadow hover:scale-105 transition-transform cursor-pointer flex items-center gap-1.5"
      >
        <StreakPetCharacter stage={current.stage} species={pet.species} size={30} reduceMotion />
      </button>
    );
  }

  const nearTop = spot.y < 120;
  const nearLeft = spot.x < 190;
  const phaseClass =
    phase === 'leaving'
      ? 'mp-pet-disappear'
      : phase === 'entering'
        ? 'mp-pet-appear'
        : '';

  return (
    <div className="fixed inset-0 pointer-events-none z-[75] overflow-hidden" aria-live="polite">
      <div
        className="absolute top-0 left-0"
        style={{
          transform: `translate3d(${spot.x}px, ${spot.y}px, 0)`,
        }}
      >
        <div
          className={`relative pointer-events-auto group select-none ${phaseClass}`}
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

          {/* Subtle Hover Controls: Move Spot, Stay/Resume, Hide */}
          <div
            className={`absolute -top-2.5 -right-2 flex items-center gap-1 transition-opacity duration-200 z-10 ${
              hovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                hopToAnotherSpot();
              }}
              title={`Appear in another spot`}
              aria-label={`Move ${pet.petName} to another spot`}
              className="p-1 rounded-full mp-surface border mp-border mp-muted hover:mp-green mp-shadow-sm cursor-pointer"
            >
              <Shuffle className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPaused((v) => !v);
                flashBubble(paused ? `${pet.petName} will pop up around again!` : `${pet.petName} will stay right here.`, 2200);
              }}
              title={paused ? 'Let companion change spots' : 'Keep in this spot'}
              aria-label={paused ? 'Resume changing spots' : 'Stay in place'}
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

          {/* Floating Heart when petted or celebrating */}
          {showHeart && (
            <span
              key={heartKey}
              className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-rose-400 mp-dog-heart"
            >
              <Heart className="w-4 h-4 fill-rose-400" />
            </span>
          )}

          {/* Grounded Clickable & Draggable Disney-Style Companion */}
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title={`Click to pet ${pet.petName} the ${speciesInfo.label} · Drag to place`}
            aria-label={`${pet.petName}, your ${speciesInfo.label}, ${streak}-day streak`}
            className={`block touch-none focus:outline-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.22)] transition-transform duration-200 ${
              dragging ? 'cursor-grabbing scale-110' : 'cursor-grab hover:scale-105'
            }`}
          >
            <div style={{ transform: spot.facingLeft && !pet.threeDEnabled ? 'scaleX(-1)' : 'none' }}>
              <StreakPet3D
                stage={current.stage}
                species={pet.species}
                size={PET_SIZE}
                pose={pose}
                mood={mood}
                lookX={pet.threeDEnabled ? (spot.facingLeft ? -0.38 : 0.38) + look.x * 0.45 : look.x}
                lookY={look.y}
                dragVelocityX={dragVelX}
                actionSeq={actionSeq}
                actionName={actionName}
                autonomousEnabled={pet.autonomousEnabled}
                reduceMotion={!motionAllowed}
                use3D={pet.threeDEnabled}
              />
            </div>
          </button>

          {/* Compact hover label */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 -bottom-2 px-2 py-0.5 rounded-full mp-surface border mp-border mp-shadow-sm inline-flex items-center gap-1 text-[10px] font-mono whitespace-nowrap transition-opacity duration-200 pointer-events-none ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-semibold mp-text">{pet.petName}</span>
            <span className="mp-faint">· {speciesInfo.label}</span>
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
