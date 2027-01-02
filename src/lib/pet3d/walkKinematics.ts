/**
 * Exact 24fps bouncy waddle walk kinematics & mood table.
 * Motion quality only — preserves each pet's own species, colours, markings, and silhouette.
 */

export const WALK_FPS = 24;

export type WalkMoodStyle =
  | 'walk'
  | 'skip'
  | 'run'
  | 'march'
  | 'creep'
  | 'shuffle'
  | 'at_risk'
  | 'toddle'
  | 'carry';

export interface WalkStyleSpec {
  style: WalkMoodStyle;
  label: string;
  /** Forward distance per single step as fraction of pet height H */
  stepLengthH: number;
  /** Frames per single step at 24fps (full 2-step cycle = framesPerStep * 2) */
  framesPerStep: number;
  /** Peak vertical bounce height as fraction of H */
  bounceH: number;
  /** Maximum side-to-side lean in degrees */
  waddleDeg: number;
  /** Forward lean in radians (positive = eager forward lean) */
  forwardLeanRad: number;
  /** Soft dough squash/stretch intensity multiplier (1 = 5% squash / 5% stretch) */
  squashScale: number;
  /** Max foot lift during swing as fraction of H */
  footLiftH: number;
  /** Arm swing amplitude in radians */
  armSwingRad: number;
  /** Outward arm balance raise in radians */
  armOutRad: number;
  /** Extra wide foot stance multiplier */
  stanceSpread: number;
}

export const WALK_STYLES: Record<WalkMoodStyle, WalkStyleSpec> = {
  walk: {
    style: 'walk',
    label: 'Everyday stroll',
    stepLengthH: 0.18,
    framesPerStep: 12,
    bounceH: 0.05,
    waddleDeg: 7,
    forwardLeanRad: 0.07,
    squashScale: 1.0,
    footLiftH: 0.08,
    armSwingRad: 0.56,
    armOutRad: 0.08,
    stanceSpread: 1.0,
  },
  skip: {
    style: 'skip',
    label: 'Happy skip',
    stepLengthH: 0.28,
    framesPerStep: 10,
    bounceH: 0.12,
    waddleDeg: 8,
    forwardLeanRad: 0.04,
    squashScale: 1.35,
    footLiftH: 0.11,
    armSwingRad: 0.85,
    armOutRad: 0.82,
    stanceSpread: 1.02,
  },
  run: {
    style: 'run',
    label: 'Excited run',
    stepLengthH: 0.35,
    framesPerStep: 6,
    bounceH: 0.08,
    waddleDeg: 6.5,
    forwardLeanRad: 0.24,
    squashScale: 1.22,
    footLiftH: 0.10,
    armSwingRad: 0.96,
    armOutRad: 0.16,
    stanceSpread: 0.98,
  },
  march: {
    style: 'march',
    label: 'Proud march',
    stepLengthH: 0.16,
    framesPerStep: 12,
    bounceH: 0.07,
    waddleDeg: 5.5,
    forwardLeanRad: -0.06,
    squashScale: 1.05,
    footLiftH: 0.12,
    armSwingRad: 0.72,
    armOutRad: 0.12,
    stanceSpread: 1.0,
  },
  creep: {
    style: 'creep',
    label: 'Curious creep',
    stepLengthH: 0.08,
    framesPerStep: 18,
    bounceH: 0.01,
    waddleDeg: 4,
    forwardLeanRad: 0.16,
    squashScale: 0.55,
    footLiftH: 0.05,
    armSwingRad: 0.24,
    armOutRad: 0.24,
    stanceSpread: 1.04,
  },
  shuffle: {
    style: 'shuffle',
    label: 'Sleepy shuffle',
    stepLengthH: 0.07,
    framesPerStep: 20,
    bounceH: 0.01,
    waddleDeg: 4.5,
    forwardLeanRad: 0.12,
    squashScale: 0.5,
    footLiftH: 0.03,
    armSwingRad: 0.18,
    armOutRad: 0.04,
    stanceSpread: 1.06,
  },
  at_risk: {
    style: 'at_risk',
    label: 'Streak at risk',
    stepLengthH: 0.10,
    framesPerStep: 16,
    bounceH: 0.02,
    waddleDeg: 4,
    forwardLeanRad: 0.05,
    squashScale: 0.72,
    footLiftH: 0.045,
    armSwingRad: 0.08,
    armOutRad: 0.0,
    stanceSpread: 1.0,
  },
  toddle: {
    style: 'toddle',
    label: 'Newborn toddle',
    stepLengthH: 0.09,
    framesPerStep: 14,
    bounceH: 0.02,
    waddleDeg: 9.5,
    forwardLeanRad: 0.04,
    squashScale: 0.88,
    footLiftH: 0.05,
    armSwingRad: 0.26,
    armOutRad: 0.62,
    stanceSpread: 1.24,
  },
  carry: {
    style: 'carry',
    label: 'Careful carry',
    stepLengthH: 0.09,
    framesPerStep: 20,
    bounceH: 0.025,
    waddleDeg: 7.5,
    forwardLeanRad: -0.09,
    squashScale: 0.9,
    footLiftH: 0.045,
    armSwingRad: 0.05,
    armOutRad: 0.0,
    stanceSpread: 1.12,
  },
};

/** Exact zero-slide screen speed: stepLength / stepTime. For 120px everyday stroll => 43.2 px/s (~31s across 1320px). */
export function getWalkSpeedPxPerSec(style: WalkMoodStyle, petSizePx: number): number {
  const s = WALK_STYLES[style] || WALK_STYLES.walk;
  const stepDistPx = s.stepLengthH * petSizePx;
  const stepTimeSec = s.framesPerStep / WALK_FPS;
  return stepDistPx / Math.max(0.05, stepTimeSec);
}

/** Cycle duration in seconds for 2 full steps (frame 25 === frame 1). */
export function getWalkCycleDurationSec(style: WalkMoodStyle): number {
  const s = WALK_STYLES[style] || WALK_STYLES.walk;
  return (s.framesPerStep * 2) / WALK_FPS;
}

export interface FootSample {
  /** Forward/back stride offset in rig units */
  zOffset: number;
  /** Lift above ground in rig units */
  liftY: number;
  /** Toe pitch (negative = toe lifted up, positive = toe pointed down) */
  pitchX: number;
  /** Squash/widen on contact for 2 frames */
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  planted: boolean;
}

export interface WalkCycleSample {
  /** Vertical body offset in rig units (relative to baseGroundY) */
  bodyY: number;
  /** Soft-dough volume-preserving scale */
  scaleX: number;
  scaleY: number;
  /** Side-to-side waddle roll (radians) */
  leanZ: number;
  /** Forward/back posture pitch (radians) */
  leanX: number;
  leftFoot: FootSample;
  rightFoot: FootSample;
  armLX: number;
  armRX: number;
  armLZ: number;
  armRZ: number;
  /** Slight extra hold pulse for proud march / soft hum on every second step */
  humPulse: number;
  /** Lazy figure-of-eight tail coordinates */
  tailYaw: number;
  tailPitch: number;
  /** True on airborne frames of Happy Skip */
  airborne: boolean;
}

const DEG = Math.PI / 180;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Samples one single half-cycle (0..12 frames normalized as u in [0, 1]) for body height,
 * lean, and squash/stretch matching Section 1.3 pose-by-pose:
 *   f0 (contact) -> f2..4 (squash -0.04H, 5°) -> f5..7 (passing 0H, 7°) -> f8..10 (rise +0.05H, 3°) -> f11..12 (fall 0H, 0°)
 */
function sampleHalfBody(u: number, style: WalkStyleSpec): { yH: number; leanDeg: number; squashY: number; scaleW: number } {
  // Proud march holds the high point slightly longer
  const riseHold = style.style === 'march' ? 0.06 : 0;

  if (u < 0.25) {
    // Contact (0) -> Squash (0.25 = frame 3)
    const k = smoothstep(u / 0.25);
    return {
      yH: lerp(0, -0.04, k) * (style.bounceH / 0.05),
      leanDeg: lerp(0, 5, k) * (style.waddleDeg / 7),
      squashY: lerp(1.0, 0.95, k),
      scaleW: lerp(1.0, 1.04, k),
    };
  }
  if (u < 0.5) {
    // Squash (0.25) -> Passing (0.5 = frame 6)
    const k = smoothstep((u - 0.25) / 0.25);
    return {
      yH: lerp(-0.04, 0.0, k) * (style.bounceH / 0.05),
      leanDeg: lerp(5, 7, k) * (style.waddleDeg / 7),
      squashY: lerp(0.95, 1.0, k),
      scaleW: lerp(1.04, 1.0, k),
    };
  }
  if (u < 0.78 + riseHold) {
    // Passing (0.5) -> Rise peak (0.78 = frame 9..10)
    const span = 0.28 + riseHold;
    const k = smoothstep(Math.min(1, (u - 0.5) / span));
    return {
      yH: lerp(0, 0.05, k) * (style.bounceH / 0.05),
      leanDeg: lerp(7, 3, k) * (style.waddleDeg / 7),
      squashY: lerp(1.0, 1.05, k),
      scaleW: lerp(1.0, 0.97, k),
    };
  }
  // Rise (0.78) -> Fall back to neutral contact (1.0 = frame 12 -> joins frame 1 identically)
  const k = smoothstep((u - (0.78 + riseHold)) / Math.max(0.08, 1 - (0.78 + riseHold)));
  return {
    yH: lerp(0.05, 0.0, k) * (style.bounceH / 0.05),
    leanDeg: lerp(3, 0, k) * (style.waddleDeg / 7),
    squashY: lerp(1.05, 1.0, k),
    scaleW: lerp(0.97, 1.0, k),
  };
}

function sampleSingleFoot(
  phase01: number,
  strideRig: number,
  liftRig: number,
  style: WalkStyleSpec
): FootSample {
  // Phase 0..0.5 = planted stance (foot travels linearly backward relative to body so world foot stays FIXED!)
  // Phase 0.5..1.0 = low swing arc forward (toes point down in swing, flip up just before landing)
  const framesPerCycle = style.framesPerStep * 2;
  const twoFrameRatio = 2 / Math.max(6, framesPerCycle);

  if (phase01 < 0.5) {
    const s = phase01 / 0.5; // 0 = touchdown ahead, 1 = push-off behind
    const zOffset = lerp(strideRig, -strideRig, s);
    // Contact flatten & widen for the first ~2 frames
    const inContactSquash = phase01 < twoFrameRatio ? 1 - phase01 / twoFrameRatio : 0;
    // Slight heel peel just before lifting off
    const heelPeel = s > 0.8 ? (s - 0.8) / 0.2 : 0;
    const contactLift = style.style === 'skip' && s > 0.65 ? Math.sin(((s - 0.65) / 0.35) * Math.PI) * liftRig * 0.45 : 0;
    return {
      zOffset,
      liftY: contactLift + heelPeel * liftRig * 0.14,
      pitchX: s < 0.12 ? -0.22 * (1 - s / 0.12) : heelPeel * 0.34,
      scaleX: 1 + 0.12 * inContactSquash,
      scaleY: 1 - 0.18 * inContactSquash,
      scaleZ: 1 + 0.08 * inContactSquash,
      planted: contactLift < 0.005,
    };
  }

  // Swing arc (0.5..1.0)
  let s = (phase01 - 0.5) / 0.5;
  // Curious creep pauses briefly mid-swing while listening
  if (style.style === 'creep' && s > 0.4 && s < 0.62) {
    s = 0.4 + (s - 0.4) * 0.15;
  }
  const zOffset = lerp(-strideRig, strideRig, smoothstep(s));
  const arc = Math.sin(s * Math.PI);
  // Toes point down mid-swing, flip up just before contact
  const toePitch = s < 0.68 ? 0.32 * Math.sin((s / 0.68) * Math.PI) : -0.24 * Math.sin(((s - 0.68) / 0.32) * Math.PI);
  return {
    zOffset,
    liftY: arc * liftRig,
    pitchX: toePitch,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    planted: false,
  };
}

/**
 * Evaluates a seamless 2-step walk cycle where normalized cyclePhase in [0, 1) loops identically (phase 1 === phase 0).
 */
export function sampleWalkCycle(
  cyclePhase01: number,
  styleName: WalkMoodStyle,
  opts?: { isQuadrupedLike?: boolean; isHopper?: boolean }
): WalkCycleSample {
  const style = WALK_STYLES[styleName] || WALK_STYLES.walk;
  const p = ((cyclePhase01 % 1) + 1) % 1;
  const isRightHalf = p < 0.5;
  const halfU = isRightHalf ? p * 2 : (p - 0.5) * 2;
  const mirror = isRightHalf ? 1 : -1;

  const half = sampleHalfBody(halfU, style);
  const rigHeightUnits = 1.65; // approximate rig height H in Three.js units

  // Hop-gather cadence for soft-bodied/hopping species (frog, axolotl, dolphin)
  let hopBonus = 0;
  if (opts?.isHopper) {
    hopBonus = Math.max(0, Math.sin(halfU * Math.PI)) * 0.045;
  }

  // Happy skip sends both feet briefly airborne
  const skipAir =
    style.style === 'skip' && halfU > 0.58 && halfU < 0.92
      ? Math.sin(((halfU - 0.58) / 0.34) * Math.PI) * 0.06
      : 0;

  const bodyY = Math.max(-0.075, half.yH * rigHeightUnits + (hopBonus + skipAir) * rigHeightUnits);
  const sqAmt = style.squashScale;
  const scaleY = 1 + (half.squashY - 1) * sqAmt;
  const scaleX = 1 + (half.scaleW - 1) * sqAmt;

  const strideRig = Math.min(0.24, Math.max(0.06, style.stepLengthH * 0.95));
  const liftRig = style.footLiftH * rigHeightUnits;

  // Rear diagonal slight delay for 4-legged-style mammals
  const rearLag = opts?.isQuadrupedLike ? 0.04 : 0;
  const rightFoot = sampleSingleFoot((p + rearLag) % 1, strideRig, liftRig, style);
  const leftFoot = sampleSingleFoot((p + 0.5) % 1, strideRig, liftRig, style);

  // Arms swing opposite legs loosely (arms cross middle on passing pose)
  const wAngle = p * Math.PI * 2;
  const armWave = Math.sin(wAngle);
  const armLX = armWave * style.armSwingRad;
  const armRX = -armWave * style.armSwingRad;
  const skipFlap = style.style === 'skip' ? Math.max(0, Math.sin(halfU * Math.PI)) * 0.48 : 0;
  const armLZ = style.armOutRad + skipFlap;
  const armRZ = -(style.armOutRad + skipFlap);

  // Hum pulse on every second step (soft nod in mouth)
  const humPulse = isRightHalf ? 0 : Math.sin(halfU * Math.PI);

  // Lazy figure-of-eight tail coordinates
  const tailYaw = Math.sin(wAngle) * 0.34;
  const tailPitch = Math.sin(wAngle * 2) * 0.16;

  return {
    bodyY,
    scaleX,
    scaleY,
    leanZ: half.leanDeg * DEG * mirror,
    leanX: style.forwardLeanRad,
    leftFoot,
    rightFoot,
    armLX,
    armRX,
    armLZ,
    armRZ,
    humPulse,
    tailYaw,
    tailPitch,
    airborne: skipAir > 0.015,
  };
}
