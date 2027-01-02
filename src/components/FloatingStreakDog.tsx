import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Heart } from 'lucide-react';
import type { NavSection } from '../types/mindpip';
import {
  computeStreakFromDates,
  getPetStageInfo,
  getSpeciesInfo,
  isReturningAfterGap,
  loadPetState,
  recordPetActivity,
  type CompanionEventPayload,
  type PetMood,
  type StreakPetState,
} from '../lib/streakPet';
import { StreakPet3D, type Pet3DPose } from './StreakPet3D';
import type { ActingAction } from '../lib/pet3d/animationEngine';
import {
  detectProtectedObstacles,
  findNearestSafeZone,
  getHomeZone,
  getPetSizeForViewport,
  getZoneById,
  getZonesForContext,
  isPathObstructed,
  type ResolvedZone,
  type ScreenLayoutContext,
} from '../lib/pet3d/safeZoneRegistry';
import {
  PetBehaviourMachine,
  type PetBehaviourState,
} from '../lib/pet3d/behaviourMachine';
import {
  PetMovementController,
  type TravelMode,
} from '../lib/pet3d/movementController';
import {
  getFrequencyIntervalMs,
  loadPetAccessibilityPrefs,
  resolveEffectiveReducedMotion,
  savePetAccessibilityPrefs,
  type PetAccessibilityPrefs,
  type PetRemoteCommand,
} from '../lib/pet3d/accessibilitySettings';
import { playPetSound } from '../lib/pet3d/petSound';

interface FloatingStreakDogProps {
  uid?: string | null;
  entryDates?: string[];
  activeNav?: NavSection;
  sidebarCollapsed?: boolean;
}

interface MotionRenderState {
  x: number;
  y: number;
  arcOffsetY: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  facingYaw: number;
  tiltZ: number;
  walkCyclePhase?: number;
}

function buildLayoutContext(
  page: NavSection,
  sidebarCollapsed: boolean,
  detected: ReturnType<typeof detectProtectedObstacles>
): ScreenLayoutContext {
  return {
    page,
    viewportW: typeof window === 'undefined' ? 1280 : window.innerWidth,
    viewportH: typeof window === 'undefined' ? 800 : window.innerHeight,
    sidebarCollapsed,
    scrollY: typeof window === 'undefined' ? 0 : window.scrollY,
    isFocusWriting: detected.isFocusWriting,
    hasOpenModal: detected.hasOpenModal,
    hasOpenDropdown: detected.hasOpenDropdown,
  };
}

export function FloatingStreakDog({
  uid,
  entryDates = [],
  activeNav = 'overview',
  sidebarCollapsed = false,
}: FloatingStreakDogProps) {
  const [pet, setPet] = useState<StreakPetState>(() => loadPetState(uid));
  const [prefs, setPrefs] = useState<PetAccessibilityPrefs>(() => loadPetAccessibilityPrefs(uid));

  const initialZones = useMemo(() => {
    const det = detectProtectedObstacles();
    const ctx = buildLayoutContext(activeNav, sidebarCollapsed, det);
    return getHomeZone(ctx, det.obstacles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [renderPos, setRenderPos] = useState<MotionRenderState>({
    x: initialZones.x,
    y: initialZones.y,
    arcOffsetY: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    facingYaw: initialZones.yaw,
    tiltZ: 0,
  });

  const [currentZoneId, setCurrentZoneId] = useState<string>(initialZones.zone.id);
  const [viewportW, setViewportW] = useState<number>(() =>
    typeof window === 'undefined' ? 1280 : window.innerWidth
  );
  const [visibleZones, setVisibleZones] = useState<ResolvedZone[]>([]);
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);

  const [mood, setMood] = useState<PetMood>('happy');
  const [pose, setPose] = useState<Pet3DPose>('wave');
  const [actionName, setActionName] = useState<ActingAction>('wave');
  const [actionSeq, setActionSeq] = useState(0);
  const [dragVelX, setDragVelX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [hasModal, setHasModal] = useState(false);
  const [fxBurst, setFxBurst] = useState<{ x: number; y: number; key: number } | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [heartKey, setHeartKey] = useState(0);
  const [showHeart, setShowHeart] = useState(false);
  const [look, setLook] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const machineRef = useRef<PetBehaviourMachine>(new PetBehaviourMachine());
  const moverRef = useRef<PetMovementController>(new PetMovementController());
  const renderPosRef = useRef(renderPos);
  renderPosRef.current = renderPos;
  const currentZoneRef = useRef(currentZoneId);
  currentZoneRef.current = currentZoneId;
  const lastMoveAtRef = useRef(Date.now());
  const userPlacedUntilRef = useRef(0);
  const bubbleTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const fxTimerRef = useRef<number | null>(null);
  const fxKeyRef = useRef(0);
  const rafRef = useRef(0);
  const dragStartRef = useRef<{
    px: number;
    py: number;
    ox: number;
    oy: number;
    lastX: number;
    lastT: number;
    moved: boolean;
  } | null>(null);
  const prevXpRef = useRef(pet.totalXp);

  const tapHistoryRef = useRef<number[]>([]);

  const speciesInfo = useMemo(() => getSpeciesInfo(pet.species), [pet.species]);
  const streak = useMemo(() => computeStreakFromDates(entryDates), [entryDates]);
  const { current } = useMemo(
    () => getPetStageInfo(streak, pet.totalXp, pet.longestStreak, pet.highestStage),
    [streak, pet.totalXp, pet.longestStreak, pet.highestStage]
  );
  const petSize = useMemo(() => getPetSizeForViewport(viewportW), [viewportW]);
  const reducedMotion = resolveEffectiveReducedMotion(prefs, pet.motionEnabled);
  const intensityScale =
    prefs.animationIntensity === 'subtle' ? 0.65 : prefs.animationIntensity === 'expressive' ? 1.15 : 1;

  const updatePrefs = useCallback(
    (patch: Partial<PetAccessibilityPrefs>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        savePetAccessibilityPrefs(uid, next);
        return next;
      });
    },
    [uid]
  );

  const flashBubble = useCallback((text: string, ms = 3400) => {
    setBubble(text);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setBubble(null), ms);
  }, []);

  const triggerFx = useCallback((x: number, y: number) => {
    fxKeyRef.current += 1;
    setFxBurst({ x, y, key: fxKeyRef.current });
    if (fxTimerRef.current) window.clearTimeout(fxTimerRef.current);
    fxTimerRef.current = window.setTimeout(() => setFxBurst(null), 650);
  }, []);

  const runAction = useCallback(
    (
      nextPose: Pet3DPose,
      nextMood: PetMood,
      nextState: PetBehaviourState,
      settleMs = 2400,
      message?: string,
      withHeart = false
    ) => {
      machineRef.current.setState(nextState);
      setMood(nextMood);
      setPose(nextPose);
      setActionName(nextPose === 'bounce' ? 'jump' : nextPose);
      setActionSeq((s) => s + 1);
      if (withHeart) {
        setHeartKey((k) => k + 1);
        setShowHeart(true);
      }
      if (message) flashBubble(message, Math.max(2600, settleMs + 900));

      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
      if (settleMs > 0) {
        settleTimerRef.current = window.setTimeout(() => {
          setShowHeart(false);
          if (!moverRef.current.isMoving()) {
            setPose('idle');
            setMood('happy');
            machineRef.current.setState('IDLE');
          }
        }, settleMs);
      }
    },
    [flashBubble]
  );

  const ensureMoveLoop = useCallback(() => {
    if (rafRef.current) return;
    const step = (now: number) => {
      const sample = moverRef.current.sample(now);
      if (!sample) {
        rafRef.current = 0;
        return;
      }
      setRenderPos({
        x: sample.x,
        y: sample.y,
        arcOffsetY: sample.arcOffsetY * intensityScale,
        scaleX: 1 + (sample.scaleX - 1) * intensityScale,
        scaleY: 1 + (sample.scaleY - 1) * intensityScale,
        opacity: sample.opacity,
        facingYaw: sample.facingYaw,
        tiltZ: sample.tiltZ * intensityScale,
        walkCyclePhase: sample.walkCyclePhase,
      });

      if (sample.done) {
        rafRef.current = 0;
        return;
      }
      rafRef.current = window.requestAnimationFrame(step);
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, [intensityScale]);

  const moveToZone = useCallback(
    (target: ResolvedZone, preferredMode: TravelMode = 'walk', message?: string) => {
      const from = renderPosRef.current;
      const dist = Math.hypot(target.x - from.x, target.y - from.y);
      const det = detectProtectedObstacles();
      const size = getPetSizeForViewport(window.innerWidth);

      if (reducedMotion || dist < 6) {
        moverRef.current.cancel();
        setCurrentZoneId(target.zone.id);
        setRenderPos({
          x: target.x,
          y: target.y,
          arcOffsetY: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          facingYaw: target.yaw,
          tiltZ: 0,
        });
        updatePrefs({ savedZoneByPage: { ...prefs.savedZoneByPage, [activeNav]: target.zone.id } });
        if (message) flashBubble(message);
        return;
      }

      let mode: TravelMode = preferredMode;
      if (
        (mode === 'walk' || mode === 'run') &&
        isPathObstructed(from.x, from.y, target.x, target.y, size, det.obstacles)
      ) {
        mode = dist < 240 ? 'hop' : 'teleport';
      }

      lastMoveAtRef.current = Date.now();
      setCurrentZoneId(target.zone.id);

      const walkLike =
        mode === 'walk' ||
        mode === 'skip' ||
        mode === 'run' ||
        mode === 'march' ||
        mode === 'creep' ||
        mode === 'shuffle' ||
        mode === 'at_risk' ||
        mode === 'toddle' ||
        mode === 'carry';

      const moveState: PetBehaviourState =
        mode === 'hop'
          ? 'HOPPING'
          : mode === 'run'
            ? 'RUNNING'
            : mode === 'teleport'
              ? 'TELEPORTING'
              : walkLike
                ? 'WALKING'
                : 'RESTING';

      machineRef.current.setState(moveState);
      const nextPose: Pet3DPose =
        mode === 'hop'
          ? 'jump'
          : mode === 'teleport'
            ? 'spin'
            : mode === 'snap'
              ? 'pretend_cross'
              : mode;
      setPose(nextPose);
      setActionName(nextPose);
      setActionSeq((s) => s + 1);
      setMood(
        mode === 'run' || mode === 'skip'
          ? 'excited'
          : mode === 'march'
            ? 'proud'
            : mode === 'shuffle'
              ? 'sleepy'
              : mode === 'at_risk'
                ? 'pleading'
                : mode === 'teleport'
                  ? 'mischievous'
                  : mode === 'snap'
                    ? 'happy'
                    : 'curious'
      );

      if (mode === 'hop') playPetSound('hop');
      else if (mode === 'teleport') {
        playPetSound('teleport');
        triggerFx(from.x + size / 2, from.y + size / 2);
      }

      if (message) flashBubble(message, 2800);

      moverRef.current.startMove({
        mode,
        fromX: from.x,
        fromY: from.y,
        toX: target.x,
        toY: target.y,
        petSizePx: size,
        targetYaw: target.yaw,
        onMidpoint: () => {
          if (mode === 'teleport') {
            triggerFx(target.x + size / 2, target.y + size / 2);
          }
        },
        onArrive: () => {
          updatePrefs({
            savedZoneByPage: { ...prefs.savedZoneByPage, [activeNav]: target.zone.id },
          });
          if (mode === 'snap') {
            setPose('pretend_cross');
            setMood('happy');
            machineRef.current.setState('INTERACTING');
          } else {
            setPose('curious');
            setMood('happy');
            machineRef.current.setState('LOOKING_AROUND');
          }
          if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
          settleTimerRef.current = window.setTimeout(() => {
            setPose('idle');
            machineRef.current.setState('IDLE');
          }, mode === 'snap' ? 1800 : 1200);
        },
      });
      ensureMoveLoop();
    },
    [reducedMotion, ensureMoveLoop, triggerFx, flashBubble, updatePrefs, prefs.savedZoneByPage, activeNav]
  );

  const pickAnotherZone = useCallback((): ResolvedZone | null => {
    const det = detectProtectedObstacles();
    const ctx = buildLayoutContext(activeNav, sidebarCollapsed, det);
    const zones = getZonesForContext(ctx, det.obstacles);
    const clear = zones.filter((z) => !z.obstructed && z.zone.id !== currentZoneRef.current);
    if (clear.length === 0) return null;
    const total = clear.reduce((s, z) => s + z.zone.priority, 0);
    let r = Math.random() * total;
    for (const item of clear) {
      r -= item.zone.priority;
      if (r <= 0) return item;
    }
    return clear[0];
  }, [activeNav, sidebarCollapsed]);

  const relocateNow = useCallback(
    (mode: TravelMode, message?: string) => {
      const target = pickAnotherZone();
      if (!target) {
        const det = detectProtectedObstacles();
        const home = getHomeZone(buildLayoutContext(activeNav, sidebarCollapsed, det), det.obstacles);
        moveToZone(home, mode, message);
        return;
      }
      moveToZone(target, mode, message);
    },
    [pickAnotherZone, activeNav, sidebarCollapsed, moveToZone]
  );

  const returnHome = useCallback(
    (mode: TravelMode = 'walk') => {
      const det = detectProtectedObstacles();
      const home = getHomeZone(buildLayoutContext(activeNav, sidebarCollapsed, det), det.obstacles);
      moveToZone(home, mode, `Heading back to ${home.zone.label}.`);
    },
    [activeNav, sidebarCollapsed, moveToZone]
  );

  // Sync pet state & prefs when account changes
  useEffect(() => {
    const loaded = loadPetState(uid);
    setPet(loaded);
    prevXpRef.current = loaded.totalXp;
    setPrefs(loadPetAccessibilityPrefs(uid));
  }, [uid]);

  // Listen to pet XP, contextual habit events, remote commands & settings updates
  useEffect(() => {
    const onPetUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StreakPetState>).detail;
      if (!detail) return;
      const gained = detail.totalXp - prevXpRef.current;
      prevXpRef.current = detail.totalXp;
      setPet(detail);
      if (gained >= 10) {
        runAction('celebrate', 'celebrating', 'CELEBRATING', 2500, detail.lastCheer, true);
      }
    };

    const onContextEvent = (e: Event) => {
      const payload = (e as CustomEvent<CompanionEventPayload>).detail;
      if (!payload) return;
      const nextState: PetBehaviourState =
        payload.event === 'journal_complete' || payload.event === 'milestone' || payload.event === 'weekly_review'
          ? 'CELEBRATING'
          : payload.event === 'checklist_complete' || payload.event === 'no_trade_day'
            ? 'PERCHING'
            : payload.event === 'break_reminder'
              ? 'STRETCHING'
              : 'RESTING';
      runAction(
        payload.action,
        payload.mood,
        nextState,
        2800,
        payload.message,
        payload.mood === 'celebrating'
      );
    };

    const onPrefsUpdated = (e: Event) => {
      const next = (e as CustomEvent<PetAccessibilityPrefs>).detail;
      if (next) setPrefs(next);
    };

    const onCommand = (e: Event) => {
      const cmd = (e as CustomEvent<PetRemoteCommand>).detail;
      if (!cmd) return;
      if (cmd === 'home') {
        returnHome('walk');
      } else if (cmd === 'crossing') {
        // Complete story-driven crossing along the bottom walking lane (shorter on phones!)
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const size = getPetSizeForViewport(vw);
        const laneY = Math.max(80, vh - size - 22);
        const isPhone = vw < 640;
        const startX = isPhone ? 18 : 24;
        const midX = isPhone ? vw * 0.42 : vw * 0.36;
        const endX = Math.max(startX + 120, vw - size - (isPhone ? 24 : 56));
        moverRef.current.cancel();
        setRenderPos({
          x: startX,
          y: laneY,
          arcOffsetY: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          facingYaw: 0.4,
          tiltZ: 0,
        });
        runAction('peek_entrance', 'curious', 'GREETING', 2200, `Here comes ${pet.petName}!`);
        window.setTimeout(() => {
          moverRef.current.startMove({
            mode: current.stage === 1 ? 'toddle' : 'walk',
            fromX: startX,
            fromY: laneY,
            toX: midX,
            toY: laneY,
            petSizePx: size,
            targetYaw: 0.92,
            onArrive: () => {
              runAction('discovery', 'curious', 'EXPLORING', 2400, 'Ooh, what is that?');
              window.setTimeout(() => {
                moverRef.current.startMove({
                  mode: isPhone ? 'skip' : 'walk',
                  fromX: midX,
                  fromY: laneY,
                  toX: endX,
                  toY: laneY,
                  petSizePx: size,
                  targetYaw: 0,
                  onArrive: () => {
                    runAction('wave', 'happy', 'CELEBRATING', 2000, `${streak}-day streak!`, true);
                  },
                });
                setPose(isPhone ? 'skip' : 'walk');
                setActionName(isPhone ? 'skip' : 'walk');
                setActionSeq((s) => s + 1);
                ensureMoveLoop();
              }, 2400);
            },
          });
          setPose(current.stage === 1 ? 'toddle' : 'walk');
          setActionName(current.stage === 1 ? 'toddle' : 'walk');
          setActionSeq((s) => s + 1);
          ensureMoveLoop();
        }, 2200);
      } else if (
        cmd === 'walk' ||
        cmd === 'skip' ||
        cmd === 'hop' ||
        cmd === 'run' ||
        cmd === 'march' ||
        cmd === 'creep' ||
        cmd === 'shuffle' ||
        cmd === 'at_risk' ||
        cmd === 'toddle' ||
        cmd === 'teleport'
      ) {
        relocateNow(cmd);
      } else {
        // Dexterity routines & gestures
        const moodMap: Partial<Record<PetRemoteCommand, PetMood>> = {
          juggle: 'excited',
          parcel: 'proud',
          petal: 'curious',
          balance: 'proud',
          paint: 'curious',
          scarf_tie: 'happy',
          milestone_dance: 'celebrating',
          trip: 'surprised',
          clap: 'excited',
          wave: 'happy',
        };
        const durMap: Partial<Record<PetRemoteCommand, number>> = {
          juggle: 4400,
          parcel: 5200,
          petal: 4000,
          balance: 4200,
          paint: 3600,
          scarf_tie: 3800,
          milestone_dance: 4600,
          trip: 2600,
          clap: 1800,
          wave: 1400,
        };
        runAction(
          cmd as Pet3DPose,
          moodMap[cmd] || 'happy',
          cmd === 'milestone_dance' ? 'CELEBRATING' : 'PLAYING',
          durMap[cmd] || 2800,
          undefined,
          cmd === 'milestone_dance'
        );
      }
    };

    window.addEventListener('trademind-pet-updated', onPetUpdate);
    window.addEventListener('trademind-pet-event', onContextEvent);
    window.addEventListener('trademind-pet-prefs-updated', onPrefsUpdated);
    window.addEventListener('trademind-pet-command', onCommand);
    return () => {
      window.removeEventListener('trademind-pet-updated', onPetUpdate);
      window.removeEventListener('trademind-pet-event', onContextEvent);
      window.removeEventListener('trademind-pet-prefs-updated', onPrefsUpdated);
      window.removeEventListener('trademind-pet-command', onCommand);
    };
  }, [runAction, relocateNow, returnHome, current.stage, ensureMoveLoop, pet.petName, streak]);

  // Page changes & sidebar collapse/expand -> smooth responsive reposition
  useEffect(() => {
    const det = detectProtectedObstacles();
    const ctx = buildLayoutContext(activeNav, sidebarCollapsed, det);
    setViewportW(ctx.viewportW);
    setVisibleZones(getZonesForContext(ctx, det.obstacles));

    const savedId = prefs.savedZoneByPage[activeNav];
    const saved = getZoneById(savedId, ctx, det.obstacles);
    const target = saved && !saved.obstructed ? saved : getHomeZone(ctx, det.obstacles);

    const dist = Math.hypot(target.x - renderPosRef.current.x, target.y - renderPosRef.current.y);
    if (dist > 14) {
      moveToZone(target, dist > 360 ? 'teleport' : 'walk');
    } else if (target.zone.id !== currentZoneRef.current) {
      setCurrentZoneId(target.zone.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNav, sidebarCollapsed]);

  useEffect(() => {
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const det = detectProtectedObstacles();
        const ctx = buildLayoutContext(activeNav, sidebarCollapsed, det);
        setViewportW(ctx.viewportW);
        setVisibleZones(getZonesForContext(ctx, det.obstacles));

        const activeZone = getZoneById(currentZoneRef.current, ctx, det.obstacles);
        const target = activeZone && !activeZone.obstructed ? activeZone : getHomeZone(ctx, det.obstacles);
        moveToZone(target, 'snap');
      }, 120);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [activeNav, sidebarCollapsed, moveToZone]);

  // Tab visibility pause
  useEffect(() => {
    const onVis = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Obstruction & focus-writing monitor
  useEffect(() => {
    if (prefs.hidden) return;
    const timer = window.setInterval(() => {
      if (dragging || moverRef.current.isMoving()) return;
      const det = detectProtectedObstacles();
      setIsWriting(det.isFocusWriting);
      setHasModal(det.hasOpenModal);

      const ctx = buildLayoutContext(activeNav, sidebarCollapsed, det);
      const currentZone = getZoneById(currentZoneRef.current, ctx, det.obstacles);

      const mustYield =
        !currentZone ||
        currentZone.obstructed ||
        (det.isFocusWriting && activeNav === 'journal' && !currentZone.zone.focusSafe);

      if (mustYield && !det.hasOpenModal) {
        const safe = getHomeZone(ctx, det.obstacles);
        if (safe.zone.id !== currentZoneRef.current && !safe.obstructed) {
          moveToZone(safe, 'walk');
        }
      }
    }, 1100);
    return () => window.clearInterval(timer);
  }, [prefs.hidden, dragging, activeNav, sidebarCollapsed, moveToZone]);

  // Initial friendly greeting (warmer after an absence — never sad or blaming!)
  useEffect(() => {
    const returning = isReturningAfterGap(entryDates);
    if (returning) {
      runAction('welcome_back', 'excited', 'GREETING', 2200, 'You came back!', true);
    }
    const t = window.setTimeout(() => {
      setPose('idle');
      setMood('happy');
      machineRef.current.setState('IDLE');
    }, returning ? 2400 : 1600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autonomous weighted behaviour engine
  useEffect(() => {
    if (!prefs.autonomousEnabled || !pet.autonomousEnabled || prefs.hidden || dragging || isTabHidden) {
      return;
    }
    const { minIdleMs, tickMs } = getFrequencyIntervalMs(prefs.movementFrequency);

    const interval = window.setInterval(() => {
      if (hovered || bubble || Date.now() < userPlacedUntilRef.current) return;

      const decision = machineRef.current.pickNext({
        page: activeNav,
        stage: current.stage,
        isFocusWriting: isWriting,
        isTabHidden,
        hasOpenModal: hasModal,
        isDragging: dragging,
        isMoving: moverRef.current.isMoving(),
        timeSinceLastMoveMs: Date.now() - lastMoveAtRef.current,
        minIdleBeforeMoveMs: minIdleMs,
        weights: prefs.customWeights,
        reducedMotion,
      });

      if (!decision) return;

      if (decision.shouldRelocate && decision.travelMode) {
        relocateNow(decision.travelMode, decision.bubble);
      } else {
        runAction(decision.action, decision.mood, decision.state, decision.durationMs, decision.bubble, false);
      }
    }, tickMs);

    return () => window.clearInterval(interval);
  }, [
    prefs.autonomousEnabled,
    prefs.movementFrequency,
    prefs.customWeights,
    prefs.hidden,
    pet.autonomousEnabled,
    dragging,
    isTabHidden,
    hovered,
    bubble,
    activeNav,
    isWriting,
    hasModal,
    reducedMotion,
    relocateNow,
    runAction,
  ]);

  // Gentle cursor proximity eye-look
  useEffect(() => {
    if (prefs.hidden || isTabHidden) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const cx = renderPosRef.current.x + petSize / 2;
        const cy = renderPosRef.current.y + petSize / 2;
        const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
        if (dist > 440) {
          setLook({ x: 0, y: 0 });
          return;
        }
        const dx = (e.clientX - cx) / 220;
        const dy = (e.clientY - cy) / 220;
        setLook({
          x: Math.max(-1, Math.min(1, dx)),
          y: Math.max(-1, Math.min(1, dy)),
        });
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [prefs.hidden, isTabHidden, petSize]);

  // Pure tap-to-pet & drag-to-safe-zone interaction (no floating control bar!)
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    moverRef.current.cancel();
    dragStartRef.current = {
      px: e.clientX,
      py: e.clientY,
      ox: renderPosRef.current.x,
      oy: renderPosRef.current.y,
      lastX: e.clientX,
      lastT: performance.now(),
      moved: false,
    };
    const det = detectProtectedObstacles();
    setVisibleZones(getZonesForContext(buildLayoutContext(activeNav, sidebarCollapsed, det), det.obstacles));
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
      setPose('giggle'); // dangling with paddling feet while dragged!
      setMood('surprised');
    }
    if (start.moved) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nx = Math.min(Math.max(10, start.ox + dx), Math.max(10, vw - petSize - 10));
      const ny = Math.min(Math.max(58, start.oy + dy), Math.max(58, vh - petSize - 10));
      setDragVelX(Math.max(-18, Math.min(18, vx)));
      setRenderPos({
        x: nx,
        y: ny,
        arcOffsetY: -6,
        scaleX: 1.04,
        scaleY: 1.04,
        opacity: 1,
        facingYaw: nx > vw * 0.5 ? -0.25 : 0.25,
        tiltZ: Math.max(-0.18, Math.min(0.18, vx * 0.012)),
      });

      const det = detectProtectedObstacles();
      const nearest = findNearestSafeZone(nx, ny, buildLayoutContext(activeNav, sidebarCollapsed, det), det.obstacles);
      setHoveredZoneId(nearest.zone.id);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDragging(false);
    setDragVelX(0);
    setHoveredZoneId(null);
    if (!start) return;

    if (start.moved) {
      const det = detectProtectedObstacles();
      const nearest = findNearestSafeZone(
        renderPosRef.current.x,
        renderPosRef.current.y,
        buildLayoutContext(activeNav, sidebarCollapsed, det),
        det.obstacles
      );
      userPlacedUntilRef.current = Date.now() + 30000;
      moveToZone(nearest, 'snap');
    } else {
      const next = recordPetActivity(uid, 'pet', entryDates);
      setPet(next);

      // Track rapid multi-taps for comic dizzy spin
      const now = Date.now();
      tapHistoryRef.current = tapHistoryRef.current.filter((t) => now - t < 1400);
      tapHistoryRef.current.push(now);

      const rect = e.currentTarget.getBoundingClientRect();
      const relY = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.4;

      if (tapHistoryRef.current.length >= 3) {
        tapHistoryRef.current = [];
        runAction('dizzy', 'surprised', 'INTERACTING', 1700, 'Whoa, spinning!', true);
      } else if (relY > 0.56) {
        // Belly tap -> happy foot kick & giggle!
        runAction('giggle', 'excited', 'INTERACTING', 1350, 'Hehe, that tickles!', true);
      } else {
        // Head tap -> closes eyes happily and leans in
        runAction('boop', 'happy', 'INTERACTING', 1100, next.lastCheer, true);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
      if (fxTimerRef.current) window.clearTimeout(fxTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Completely gone when hidden from Settings or Companion Home!
  if (prefs.hidden) {
    return null;
  }

  const nearTop = renderPos.y < 150;
  const nearLeft = renderPos.x < 220;
  const showZoneGuides = dragging || prefs.showSafeZones;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[70] overflow-hidden"
      style={{ opacity: hasModal ? 0.14 : 1, transition: 'opacity 220ms ease' }}
      aria-live="polite"
    >
      {/* Safe Zone Visual Pads (visible during drag or when toggled on from Settings) */}
      {showZoneGuides &&
        visibleZones.map((rz) => {
          const isTarget = hoveredZoneId === rz.zone.id || currentZoneId === rz.zone.id;
          return (
            <div
              key={rz.zone.id}
              style={{
                width: petSize,
                height: petSize,
                transform: `translate3d(${rz.x}px, ${rz.y}px, 0)`,
              }}
              className={`absolute top-0 left-0 rounded-2xl border border-dashed flex items-end justify-center pb-1.5 transition-colors duration-150 ${
                rz.obstructed
                  ? 'border-rose-500/45 bg-rose-500/8'
                  : isTarget
                    ? 'border-emerald-500 bg-emerald-500/14'
                    : 'border-emerald-500/40 bg-emerald-500/6'
              }`}
            >
              <span className="text-[9px] font-mono mp-text opacity-80 px-1 truncate max-w-full">
                {rz.zone.label}
              </span>
            </div>
          );
        })}

      {/* Teleport Shimmer Burst Ring */}
      {fxBurst && (
        <div
          key={fxBurst.key}
          style={{
            transform: `translate3d(${fxBurst.x - 42}px, ${fxBurst.y - 42}px, 0)`,
          }}
          className="absolute top-0 left-0 w-[84px] h-[84px] rounded-full border-2 border-emerald-400/75 bg-emerald-400/15 mp-pet-appear pointer-events-none"
        />
      )}

      {/* Clean Living 3D Companion (no floating buttons or control bar) */}
      <div
        className="absolute top-0 left-0"
        style={{
          transform: `translate3d(${renderPos.x}px, ${renderPos.y + renderPos.arcOffsetY}px, 0)`,
          opacity: renderPos.opacity,
          willChange: 'transform, opacity',
        }}
      >
        <div
          className="relative pointer-events-auto select-none"
          onMouseEnter={() => {
            setHovered(true);
            if (pose === 'idle' && !moverRef.current.isMoving()) setMood('curious');
          }}
          onMouseLeave={() => {
            setHovered(false);
            if (pose === 'idle' && !moverRef.current.isMoving()) setMood('happy');
          }}
        >
          {/* Gentle Speech Bubble */}
          {bubble && (
            <div
              className={`absolute ${nearTop ? 'top-full mt-2.5' : 'bottom-full mb-2.5'} ${
                nearLeft ? 'left-0' : 'right-0'
              } w-52 px-3 py-2 rounded-xl mp-surface border mp-border mp-shadow text-[11.5px] mp-text leading-snug pointer-events-none`}
            >
              <p>{bubble}</p>
            </div>
          )}

          {/* Floating Heart Reaction */}
          {showHeart && (
            <span
              key={heartKey}
              className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-rose-400 mp-dog-heart"
            >
              <Heart className="w-4 h-4 fill-rose-400" />
            </span>
          )}

          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title={`Click to pet ${pet.petName} · Drag to a safe spot (manage in Settings)`}
            aria-label={`${pet.petName}, your ${speciesInfo.label}, ${streak}-day streak`}
            style={{
              transform: `scale(${renderPos.scaleX}, ${renderPos.scaleY}) rotate(${renderPos.tiltZ}rad)`,
              transformOrigin: 'center bottom',
            }}
            className={`block touch-none focus:outline-none drop-shadow-[0_8px_14px_rgba(0,0,0,0.16)] ${
              dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <StreakPet3D
              stage={current.stage}
              species={pet.species}
              size={petSize}
              pose={pose}
              mood={mood}
              lookX={look.x}
              lookY={look.y}
              orbitYaw={renderPos.facingYaw}
              dragVelocityX={dragVelX}
              actionSeq={actionSeq}
              actionName={actionName}
              walkCyclePhase={renderPos.walkCyclePhase}
              autonomousEnabled={prefs.autonomousEnabled && pet.autonomousEnabled && !isWriting}
              reduceMotion={reducedMotion}
              use3D={pet.threeDEnabled}
            />
          </button>

          {/* Subtle hover name tag */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 -bottom-2 px-2 py-0.5 rounded-lg mp-surface border mp-border mp-shadow-sm inline-flex items-center gap-1 text-[10px] font-mono whitespace-nowrap transition-opacity duration-150 pointer-events-none ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-semibold mp-text">{pet.petName}</span>
            <span className="mp-faint">·</span>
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
