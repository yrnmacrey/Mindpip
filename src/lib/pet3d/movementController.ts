export type TravelMode = 'walk' | 'hop' | 'run' | 'teleport' | 'snap';

export interface MovementPoseSample {
  x: number;
  y: number;
  /** Vertical jump/hop lift offset in px (negative moves up) */
  arcOffsetY: number;
  /** Scale squash & stretch [sx, sy] */
  scaleX: number;
  scaleY: number;
  /** Opacity 0..1 (for teleport blink-transition) */
  opacity: number;
  /** Horizontal yaw angle in radians so the 3D pet faces travel direction */
  facingYaw: number;
  /** Gentle bank/lean angle in radians */
  tiltZ: number;
  /** Current movement phase for triggering teleport shimmer FX */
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
  targetYaw: number;
  startAt: number;
  durationMs: number;
  midpointTriggered: boolean;
  onArrive?: () => void;
  onMidpoint?: () => void;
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
 * Physics-driven character relocation engine supporting:
 * - Walking (smooth accel/decel, step cadence bob, facing direction)
 * - Hopping (anticipation -> squash -> take-off -> arc -> landing -> recovery)
 * - Running (playful burst with lean)
 * - Dexter-inspired Teleport (head turn -> prepare crouch/spin -> shimmer -> relocate -> settle)
 * - Snap (gentle damped settle after user drag release)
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
    targetYaw: number;
    onMidpoint?: () => void;
    onArrive?: () => void;
  }): void {
    const dist = Math.hypot(opts.toX - opts.fromX, opts.toY - opts.fromY);
    let durationMs = 1200;

    if (opts.mode === 'walk') {
      durationMs = Math.min(3400, Math.max(1200, dist * 3.1));
    } else if (opts.mode === 'run') {
      durationMs = Math.min(1800, Math.max(760, dist * 1.45));
    } else if (opts.mode === 'hop') {
      durationMs = Math.min(1150, Math.max(760, dist * 1.65));
    } else if (opts.mode === 'teleport') {
      durationMs = 1120; // quick playful acting sequence, never sluggish
    } else {
      durationMs = 460;
    }

    this.move = {
      mode: opts.mode,
      fromX: opts.fromX,
      fromY: opts.fromY,
      toX: opts.toX,
      toY: opts.toY,
      targetYaw: opts.targetYaw,
      startAt: performance.now(),
      durationMs,
      midpointTriggered: false,
      onMidpoint: opts.onMidpoint,
      onArrive: opts.onArrive,
    };
  }

  public sample(now: number): MovementPoseSample | null {
    const m = this.move;
    if (!m) return null;

    const elapsed = Math.max(0, now - m.startAt);
    const t = Math.min(1, elapsed / m.durationMs);
    const dir = m.toX >= m.fromX ? 1 : -1;
    const travelYaw = Math.abs(m.toX - m.fromX) > 20 ? dir * 0.82 : m.targetYaw;

    // ── WALKING ──
    if (m.mode === 'walk') {
      const e = easeInOutSine(t);
      const x = m.fromX + (m.toX - m.fromX) * e;
      const y = m.fromY + (m.toY - m.fromY) * e;
      const steps = Math.max(3, Math.round(m.durationMs / 240));
      const bobPhase = t * steps * Math.PI;
      const stepBob = Math.abs(Math.sin(bobPhase)) * 6.5 * Math.sin(t * Math.PI);
      const tilt = Math.sin(bobPhase) * 0.06 * Math.sin(t * Math.PI);
      const facing = t < 0.86 ? travelYaw : m.targetYaw;

      if (t >= 1) {
        const cb = m.onArrive;
        this.move = null;
        cb?.();
        return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, fxPhase: 'none', done: true };
      }
      return { x, y, arcOffsetY: -stepBob, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: facing, tiltZ: tilt, fxPhase: 'none', done: false };
    }

    // ── RUNNING ──
    if (m.mode === 'run') {
      const e = easeInOutSine(t);
      const x = m.fromX + (m.toX - m.fromX) * e;
      const y = m.fromY + (m.toY - m.fromY) * e;
      const strides = Math.max(4, Math.round(m.durationMs / 150));
      const bob = Math.abs(Math.sin(t * strides * Math.PI)) * 10 * Math.sin(t * Math.PI);
      const lean = dir * 0.14 * Math.sin(t * Math.PI);

      if (t >= 1) {
        const cb = m.onArrive;
        this.move = null;
        cb?.();
        return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, fxPhase: 'none', done: true };
      }
      return { x, y, arcOffsetY: -bob, scaleX: 1.03, scaleY: 0.97, opacity: 1, facingYaw: t < 0.88 ? travelYaw : m.targetYaw, tiltZ: lean, fxPhase: 'none', done: false };
    }

    // ── HOPPING (7-stage acting: anticipation -> squash -> take-off -> flight -> landing -> recovery) ──
    if (m.mode === 'hop') {
      const dist = Math.hypot(m.toX - m.fromX, m.toY - m.fromY);
      const peakHeight = Math.min(120, Math.max(48, dist * 0.24));

      if (t < 0.18) {
        // Anticipation & squash
        const p = t / 0.18;
        return {
          x: m.fromX,
          y: m.fromY,
          arcOffsetY: 0,
          scaleX: 1 + 0.14 * p,
          scaleY: 1 - 0.16 * p,
          opacity: 1,
          facingYaw: travelYaw,
          tiltZ: 0,
          fxPhase: 'prepare',
          done: false,
        };
      }

      if (t < 0.78) {
        // Take-off & parabolic flight arc
        const p = (t - 0.18) / 0.6;
        const x = m.fromX + (m.toX - m.fromX) * easeInOutSine(p);
        const y = m.fromY + (m.toY - m.fromY) * easeInOutSine(p);
        const arc = Math.sin(p * Math.PI) * peakHeight;
        const stretch = 1 + 0.11 * Math.cos(p * Math.PI * 2);
        return {
          x,
          y,
          arcOffsetY: -arc,
          scaleX: 1 / Math.sqrt(Math.max(0.85, stretch)),
          scaleY: Math.min(1.12, stretch),
          opacity: 1,
          facingYaw: travelYaw,
          tiltZ: dir * 0.1 * (0.5 - p),
          fxPhase: 'none',
          done: false,
        };
      }

      if (t < 1) {
        // Landing squash & spring recovery
        const p = (t - 0.78) / 0.22;
        const damp = Math.sin(p * Math.PI);
        return {
          x: m.toX,
          y: m.toY,
          arcOffsetY: 0,
          scaleX: 1 + 0.14 * damp,
          scaleY: 1 - 0.15 * damp,
          opacity: 1,
          facingYaw: m.targetYaw,
          tiltZ: 0,
          fxPhase: 'settle',
          done: false,
        };
      }

      const cb = m.onArrive;
      this.move = null;
      cb?.();
      return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, fxPhase: 'none', done: true };
    }

    // ── TELEPORT (Character-acted signature transition) ──
    if (m.mode === 'teleport') {
      // 0..0.28: notice destination, turn head, crouch prepare
      if (t < 0.28) {
        const p = t / 0.28;
        return {
          x: m.fromX,
          y: m.fromY,
          arcOffsetY: -6 * Math.sin(p * Math.PI),
          scaleX: 1 + 0.12 * p,
          scaleY: 1 - 0.14 * p,
          opacity: 1,
          facingYaw: travelYaw,
          tiltZ: dir * 0.08 * p,
          fxPhase: 'prepare',
          done: false,
        };
      }
      // 0.28..0.48: swirl & shimmer vanish
      if (t < 0.48) {
        const p = (t - 0.28) / 0.2;
        return {
          x: m.fromX,
          y: m.fromY,
          arcOffsetY: -18 * p,
          scaleX: 1 - 0.85 * easeOutCubic(p),
          scaleY: 1 + 0.28 * Math.sin(p * Math.PI) - 0.82 * p * p,
          opacity: 1 - easeOutCubic(p),
          facingYaw: travelYaw + p * Math.PI * 1.4,
          tiltZ: 0,
          fxPhase: 'burst-out',
          done: false,
        };
      }
      // Midpoint swap trigger
      if (!m.midpointTriggered) {
        m.midpointTriggered = true;
        m.onMidpoint?.();
      }
      // 0.48..0.74: pop-in burst at destination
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
          fxPhase: 'burst-in',
          done: false,
        };
      }
      // 0.74..1: gentle look-around settle
      if (t < 1) {
        const p = (t - 0.74) / 0.26;
        const bounce = Math.sin(p * Math.PI);
        return {
          x: m.toX,
          y: m.toY,
          arcOffsetY: 0,
          scaleX: 1 + 0.06 * bounce,
          scaleY: 1 - 0.06 * bounce,
          opacity: 1,
          facingYaw: m.targetYaw + Math.sin(p * Math.PI * 2) * 0.12,
          tiltZ: 0,
          fxPhase: 'settle',
          done: false,
        };
      }

      const cb = m.onArrive;
      this.move = null;
      cb?.();
      return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, fxPhase: 'none', done: true };
    }

    // ── SNAP (smooth damped release after dragging) ──
    const e = easeOutCubic(t);
    const x = m.fromX + (m.toX - m.fromX) * e;
    const y = m.fromY + (m.toY - m.fromY) * e;
    const bounce = Math.sin(t * Math.PI);
    if (t >= 1) {
      const cb = m.onArrive;
      this.move = null;
      cb?.();
      return { x: m.toX, y: m.toY, arcOffsetY: 0, scaleX: 1, scaleY: 1, opacity: 1, facingYaw: m.targetYaw, tiltZ: 0, fxPhase: 'none', done: true };
    }
    return {
      x,
      y,
      arcOffsetY: -10 * bounce,
      scaleX: 1 + 0.07 * (1 - e),
      scaleY: 1 - 0.07 * (1 - e),
      opacity: 1,
      facingYaw: m.targetYaw,
      tiltZ: 0,
      fxPhase: 'settle',
      done: false,
    };
  }
}
