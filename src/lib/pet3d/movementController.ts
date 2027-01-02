import { getWalkCycleDurationSec, getWalkSpeedPxPerSec, WALK_STYLES, type WalkMoodStyle } from './walkKinematics';

export type TravelMode =
  | 'walk'
  | 'skip'
  | 'hop'
  | 'run'
  | 'march'
  | 'creep'
  | 'shuffle'
  | 'at_risk'
  | 'toddle'
  | 'carry'
  | 'teleport'
  | 'snap';

export interface MovementPoseSample {
  x: number;
  y: number;
  /** Vertical jump/hop lift offset in px (negative moves up) */
  arcOffsetY: number;
  /** Scale squash & stretch [sx, sy] */
  scaleX: number;
  scaleY: number;
  /** Opacity 0..1 (for teleport blink-transition or peek edge hide) */
  opacity: number;
  /** Horizontal yaw angle in radians so the 3D pet faces travel direction */
  facingYaw: number;
  /** Gentle bank/lean angle in radians */
  tiltZ: number;
  /** Exact normalized walk cycle phase [0, 1) synchronized to screen pixels to eliminate foot sliding */
  walkCyclePhase: number;
  /** Active walk style when stepping */
  walkStyle?: WalkMoodStyle;
  /** Current movement phase for triggering FX */
  fxPhase: 'none' | 'prepare' | 'burst-out' | 'burst-in' | 'settle';
  /** Done flag */
  done: boolean;
}

export interface ActiveMove {
  mode: TravelMode;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  petSizePx: number;
  targetYaw: number;
  startAt: number;
  durationMs: number;
  cycleDurationSec: number;
  midpointTriggered: boolean;
  onArrive?: () => void;
  onMidpoint?: () => void;
}

const WALK_MODES: readonly TravelMode[] = [
  'walk',
  'skip',
  'run',
  'march',
  'creep',
  'shuffle',
  'at_risk',
  'toddle',
  'carry',
];

function isWalkMode(mode: TravelMode): mode is WalkMoodStyle {
  return (WALK_MODES as readonly string[]).includes(mode);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Zero-slide physics-driven relocation engine:
 * - Speed strictly equals stepLength / stepTime (no sliding feet!)
 * - Supports all 8 mood walks + heavy carry walk
 * - Supports anticipation -> crouch -> arc -> squash-landing hops
 * - Supports gentle character-acted teleport and damped drag-snap
 */
export class PetMovementController {
  private move: ActiveMove | null = null;

  public isMoving(): boolean {
    return this.move !== null;
  }

  public getActiveMode(): TravelMode | null {
    return this.move ? this.move.mode : null;
  }

  public cancel(): void {
    this.move = null;
  }

  public startMove(opts: {
    mode: TravelMode;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    petSizePx?: number;
    targetYaw: number;
    onMidpoint?: () => void;
    onArrive?: () => void;
  }): void {
    const petSizePx = Math.max(48, opts.petSizePx || 112);
    const dist = Math.hypot(opts.toX - opts.fromX, opts.toY - opts.fromY);
    let durationMs = 1200;
    let cycleDurationSec = 1.0;

    if (isWalkMode(opts.mode)) {
      const speedPxPerSec = getWalkSpeedPxPerSec(opts.mode, petSizePx);
      cycleDurationSec = getWalkCycleDurationSec(opts.mode);
      // Exact speed = stepLength / stepTime so feet never slide across the screen!
      const rawMs = (dist / Math.max(12, speedPxPerSec)) * 1000;
      durationMs = Math.max(500, rawMs);
    } else if (opts.mode === 'hop') {
      // 6 frames crouch + 16 frames air + 10 frames settle ≈ 1.3s max
      durationMs = Math.min(1350, Math.max(760, dist * 1.8));
    } else if (opts.mode === 'teleport') {
      durationMs = 1120;
    } else {
      durationMs = 460;
    }

    this.move = {
      mode: opts.mode,
      fromX: opts.fromX,
      fromY: opts.fromY,
      toX: opts.toX,
      toY: opts.toY,
      petSizePx,
      targetYaw: opts.targetYaw,
      startAt: performance.now(),
      durationMs,
      cycleDurationSec,
      midpointTriggered: false,
      onMidpoint: opts.onMidpoint,
      onArrive: opts.onArrive,
    };
  }

  public sample(now: number): MovementPoseSample | null {
    const m = this.move;
    if (!m) return null;

    const elapsedMs = Math.max(0, now - m.startAt);
    const elapsedSec = elapsedMs / 1000;
    const t = Math.min(1, elapsedMs / m.durationMs);
    const dir = m.toX >= m.fromX ? 1 : -1;
    const dxAbs = Math.abs(m.toX - m.fromX);
    const travelYaw = dxAbs > 16 ? dir * 0.92 : m.targetYaw;

    // ── EXACT ZERO-SLIDE WALK MODES (all 8 moods + heavy carry) ──
    if (isWalkMode(m.mode)) {
      const style = WALK_STYLES[m.mode];
      // Linear middle velocity keeps foot contact strictly locked to screen pixels;
      // tiny 6% ease-in/out ramp handles first/last short stop step cleanly
      const ramp = 0.06;
      let progress = t;
      if (t < ramp) {
        const u = t / ramp;
        progress = ramp * 0.5 * u * u;
      } else if (t > 1 - ramp) {
        const u = (1 - t) / ramp;
        progress = 1 - ramp * 0.5 * u * u;
      }
      // Re-normalize tiny ramp offset so end lands exactly on toX/toY
      const norm = (progress - 0) / (1 - ramp * 0);
      const x = m.fromX + (m.toX - m.fromX) * Math.min(1, Math.max(0, norm));
      const y = m.fromY + (m.toY - m.fromY) * Math.min(1, Math.max(0, norm));

      // Lock stride cycle directly to actual elapsed distance traveled so feet NEVER slide!
      const traveledPx = Math.hypot(x - m.fromX, y - m.fromY);
      const cycleDistPx = Math.max(8, style.stepLengthH * m.petSizePx * 2);
      const walkCyclePhase = (traveledPx / cycleDistPx) % 1;

      const facing = t < 0.92 ? travelYaw : m.targetYaw;

      if (t >= 1) {
        const cb = m.onArrive;
        this.move = null;
        cb?.();
        return {
          x: m.toX,
          y: m.toY,
          arcOffsetY: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          facingYaw: m.targetYaw,
          tiltZ: 0,
          walkCyclePhase: 0,
          walkStyle: m.mode,
          fxPhase: 'none',
          done: true,
        };
      }

      return {
        x,
        y,
        arcOffsetY: 0, // vertical bounce handled cleanly in 3D rig (zero double-bounce!)
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        facingYaw: facing,
        tiltZ: 0,
        walkCyclePhase: elapsedSec > 0 ? walkCyclePhase : 0,
        walkStyle: m.mode,
        fxPhase: 'none',
        done: false,
      };
    }

    // ── HOPPING (6-frame crouch -> parabolic arc -> soft squash & 2 tiny wobbles) ──
    if (m.mode === 'hop') {
      const dist = Math.hypot(m.toX - m.fromX, m.toY - m.fromY);
      const peakHeight = Math.min(125, Math.max(46, dist * 0.24));

      if (t < 0.2) {
        const p = t / 0.2;
        return {
          x: m.fromX,
          y: m.fromY,
          arcOffsetY: 0,
          scaleX: 1 + 0.08 * p,
          scaleY: 1 - 0.1 * p,
          opacity: 1,
          facingYaw: travelYaw,
          tiltZ: 0,
          walkCyclePhase: 0,
          fxPhase: 'prepare',
          done: false,
        };
      }

      if (t < 0.72) {
        const p = (t - 0.2) / 0.52;
        const x = m.fromX + (m.toX - m.fromX) * easeInOutSine(p);
        const y = m.fromY + (m.toY - m.fromY) * easeInOutSine(p);
        const arc = Math.sin(p * Math.PI) * peakHeight;
        const stretch = 1 + 0.07 * Math.cos(p * Math.PI * 2);
        return {
          x,
          y,
          arcOffsetY: -arc,
          scaleX: 1 / Math.sqrt(Math.max(0.9, stretch)),
          scaleY: Math.min(1.08, stretch),
          opacity: 1,
          facingYaw: travelYaw,
          tiltZ: dir * 0.08 * (0.5 - p),
          walkCyclePhase: 0,
          fxPhase: 'none',
          done: false,
        };
      }

      if (t < 1) {
        const p = (t - 0.72) / 0.28;
        const damp = Math.sin(p * Math.PI) * (1 - p * 0.35);
        const wobble = Math.sin(p * Math.PI * 3) * 0.05 * (1 - p);
        return {
          x: m.toX,
          y: m.toY,
          arcOffsetY: 0,
          scaleX: 1 + 0.09 * damp,
          scaleY: 1 - 0.1 * damp,
          opacity: 1,
          facingYaw: m.targetYaw,
          tiltZ: wobble,
          walkCyclePhase: 0,
          fxPhase: 'settle',
          done: false,
        };
      }

      const cb = m.onArrive;
      this.move = null;
      cb?.();
      return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, walkCyclePhase: 0, fxPhase: 'none', done: true };
    }

    // ── TELEPORT ──
    if (m.mode === 'teleport') {
      if (t < 0.28) {
        const p = t / 0.28;
        return {
          x: m.fromX,
          y: m.fromY,
          arcOffsetY: -6 * Math.sin(p * Math.PI),
          scaleX: 1 + 0.08 * p,
          scaleY: 1 - 0.1 * p,
          opacity: 1,
          facingYaw: travelYaw,
          tiltZ: dir * 0.08 * p,
          walkCyclePhase: 0,
          fxPhase: 'prepare',
          done: false,
        };
      }
      if (t < 0.48) {
        const p = (t - 0.28) / 0.2;
        return {
          x: m.fromX,
          y: m.fromY,
          arcOffsetY: -18 * p,
          scaleX: 1 - 0.85 * easeOutCubic(p),
          scaleY: 1 + 0.22 * Math.sin(p * Math.PI) - 0.8 * p * p,
          opacity: 1 - easeOutCubic(p),
          facingYaw: travelYaw + p * Math.PI * 1.4,
          tiltZ: 0,
          walkCyclePhase: 0,
          fxPhase: 'burst-out',
          done: false,
        };
      }
      if (!m.midpointTriggered) {
        m.midpointTriggered = true;
        m.onMidpoint?.();
      }
      if (t < 0.74) {
        const p = (t - 0.48) / 0.26;
        const pop = easeOutBack(p);
        return {
          x: m.toX,
          y: m.toY,
          arcOffsetY: -16 * (1 - p),
          scaleX: Math.max(0.15, pop),
          scaleY: Math.max(0.15, pop),
          opacity: Math.min(1, p * 1.6),
          facingYaw: m.targetYaw,
          tiltZ: 0,
          walkCyclePhase: 0,
          fxPhase: 'burst-in',
          done: false,
        };
      }
      if (t < 1) {
        const p = (t - 0.74) / 0.26;
        const bounce = Math.sin(p * Math.PI);
        return {
          x: m.toX,
          y: m.toY,
          arcOffsetY: 0,
          scaleX: 1 + 0.05 * bounce,
          scaleY: 1 - 0.05 * bounce,
          opacity: 1,
          facingYaw: m.targetYaw + Math.sin(p * Math.PI * 2) * 0.12,
          tiltZ: 0,
          walkCyclePhase: 0,
          fxPhase: 'settle',
          done: false,
        };
      }

      const cb = m.onArrive;
      this.move = null;
      cb?.();
      return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, walkCyclePhase: 0, fxPhase: 'none', done: true };
    }

    // ── SNAP (smooth damped release after dragging with soft squash & tiny pretend-cross bounce) ──
    const e = easeOutCubic(t);
    const x = m.fromX + (m.toX - m.fromX) * e;
    const y = m.fromY + (m.toY - m.fromY) * e;
    const bounce = Math.sin(t * Math.PI);
    if (t >= 1) {
      const cb = m.onArrive;
      this.move = null;
      cb?.();
      return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, walkCyclePhase: 0, fxPhase: 'none', done: true };
    }
    return {
      x,
      y,
      arcOffsetY: -10 * bounce,
      scaleX: 1 + 0.06 * (1 - e),
      scaleY: 1 - 0.06 * (1 - e),
      opacity: 1,
      facingYaw: m.targetYaw,
      tiltZ: 0,
      walkCyclePhase: 0,
      fxPhase: 'settle',
      done: false,
    };
  }
}
